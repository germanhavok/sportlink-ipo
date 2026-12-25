import { Inject, Injectable } from "@nestjs/common";
import { CLOCK, Clock } from "../../common/clock";
import { ApiException } from "../../common/api-exception";
import {
  COMMENTS_REPOSITORY,
  CommentsRepository,
} from "../../comments/comments.repository";
import { ActivityEvent } from "../../events/activity-event.entity";
import { EventStatus } from "../../events/activity-format";
import { EventDto } from "../../events/dto/event.dto";
import { UpdateEventDto } from "../../events/dto/event-input.dto";
import { EventsService } from "../../events/events.service";
import { AuthenticatedUser } from "../../auth/authenticated-user";
import { eventJoinState } from "../../events/event-rules";
import {
  EVENTS_REPOSITORY,
  EventsRepository,
} from "../../events/events.repository";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../../notifications/notifications.port";
import { NotificationType } from "../../notifications/notification.entity";
import { notificationText } from "../../notifications/notification-texts";
import { notifyEventParticipants } from "../../notifications/notify-event-participants";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../../persistence/transaction-runner";
import {
  PARTICIPATIONS_REPOSITORY,
  ParticipationsRepository,
} from "../../participations/participations.repository";
import { ParticipationStatus } from "../../participations/participation-status.enum";
import {
  USERS_REPOSITORY,
  UsersRepository,
} from "../../users/users.repository";
import {
  AdminEventDto,
  AdminEventListDto,
  AdminListEventsQueryDto,
} from "./admin-event.dto";

/** Модерирует встречи атомарно и возвращает административные сведения без секретов аккаунтов. */
@Injectable()
export class AdminEventsService {
  constructor(
    private readonly eventUpdates: EventsService,
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(PARTICIPATIONS_REPOSITORY)
    private readonly participations: ParticipationsRepository,
    @Inject(COMMENTS_REPOSITORY) private readonly comments: CommentsRepository,
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
  ) {}

  /** Возвращает все состояния с периодами начала и модерации [from, to) и сортировкой до пагинации. Отклоняет пустые и обратные диапазоны. */
  async list(query: AdminListEventsQueryDto): Promise<AdminEventListDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const from = query.from === undefined ? undefined : new Date(query.from);
    const to = query.to === undefined ? undefined : new Date(query.to);
    if (from && to && from >= to)
      throw ApiException.badRequest(
        "Начало периода мероприятий должно быть раньше окончания",
      );
    const moderatedFrom =
      query.moderatedFrom === undefined
        ? undefined
        : new Date(query.moderatedFrom);
    const moderatedTo =
      query.moderatedTo === undefined ? undefined : new Date(query.moderatedTo);
    if (moderatedFrom && moderatedTo && moderatedFrom >= moderatedTo)
      throw ApiException.badRequest(
        "Начало периода модерации должно быть раньше окончания",
      );
    const result = await this.events.listForAdmin({
      ...query,
      from,
      to,
      moderatedFrom,
      moderatedTo,
      page,
      limit,
    });
    return {
      items: await Promise.all(
        result.items.map((event) => this.project(event)),
      ),
      total: result.total,
      page,
      limit,
    };
  }

  /** Показывает встречу любого статуса, причины решений, автора и счётчики. */
  async get(id: number): Promise<AdminEventDto> {
    const event = await this.events.findById(id);
    if (!event) throw ApiException.notFound("Мероприятие не найдено");
    return this.project(event);
  }

  /** Редактирует встречу общим сценарием и возвращает административную карточку. */
  async update(
    id: number,
    actor: AuthenticatedUser,
    version: number,
    dto: UpdateEventDto,
  ): Promise<AdminEventDto> {
    const event = await this.eventUpdates.updateByModerator(
      id,
      actor,
      version,
      dto,
    );
    return this.project(event);
  }

  /** Модерирует встречу и уведомляет автора и активных участников в одной транзакции. */
  async moderate(
    id: number,
    moderatorId: number,
    status: EventStatus.Unpublished | EventStatus.Deleted,
    reason: string,
  ): Promise<AdminEventDto> {
    const event = await this.transactions.run(async (tx) => {
      const moderated = await tx.events.moderate(id, (current) => {
        if (
          current.status === EventStatus.Deleted ||
          (status === EventStatus.Unpublished &&
            current.status !== EventStatus.Published)
        ) {
          throw ApiException.conflict("Мероприятие уже снято/удалено");
        }
        return {
          ...current,
          status,
          moderationReason: reason,
          moderatedByUserId: moderatorId,
          moderatedAt: this.clock.now(),
        };
      });
      const organization =
        moderated.organizationId === null
          ? null
          : await tx.organizations.findById(moderated.organizationId);
      const organizerId = organization?.accountId ?? moderated.organizerUserId;
      if (organizerId !== moderatorId)
        await this.notifications.notify(tx, {
          userIds: [organizerId],
          type: NotificationType.EventModerated,
          ...notificationText(NotificationType.EventModerated, {
            eventTitle: moderated.title,
            reason,
            removed: status === EventStatus.Deleted,
          }),
          link: `/my-events/${id}`,
          payload: { eventId: id },
        });
      await notifyEventParticipants(
        tx,
        this.notifications,
        moderated,
        NotificationType.EventModerated,
        [moderatorId, organizerId],
      );
      return moderated;
    });
    return this.project(event);
  }

  private async project(event: ActivityEvent): Promise<AdminEventDto> {
    const [participantsCount, pending, comments, moderator] = await Promise.all(
      [
        this.participations.countConfirmed(event.id),
        this.participations.list({
          eventId: event.id,
          status: ParticipationStatus.Pending,
          page: 1,
          limit: 1,
        }),
        this.comments.list(event.id, { page: 1, limit: 1 }),
        event.moderatedByUserId === null
          ? null
          : this.users.findById(event.moderatedByUserId),
      ],
    );
    const dto = EventDto.fromEntity(event);
    return {
      ...dto,
      organizer: { ...dto.organizer, login: event.organizer.login },
      organization:
        event.organization && dto.organization
          ? { ...dto.organization, status: event.organization.status }
          : null,
      participantsCount,
      pendingCount: pending.total,
      commentsCount: comments.total,
      spotsLeft:
        event.maxParticipants === null
          ? null
          : Math.max(0, event.maxParticipants - participantsCount),
      joinState: eventJoinState(event, this.clock.now()),
      moderatedBy: moderator
        ? { id: moderator.id, name: moderator.name }
        : null,
    };
  }
}
