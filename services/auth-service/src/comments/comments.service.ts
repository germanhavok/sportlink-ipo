import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { toPageRequest } from "../common/pagination";
import { ActivityEvent } from "../events/activity-event.entity";
import {
  EVENTS_REPOSITORY,
  EventsRepository,
} from "../events/events.repository";
import {
  ORGANIZATIONS_REPOSITORY,
  OrganizationsRepository,
} from "../organizations/organizations.repository";
import { UserRole } from "../users/user-role.enum";
import {
  CommentsQueryDto,
  CreateEventCommentDto,
  EventCommentDto,
  EventCommentPageDto,
} from "./comments.dto";
import { COMMENTS_REPOSITORY, CommentsRepository } from "./comments.repository";
import { CommentStatus, EventComment } from "./event-comment.entity";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";
import { notificationText } from "../notifications/notification-texts";
import { NotificationType } from "../notifications/notification.entity";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";

/** Проверяет доступ к обсуждению и раскрывает скрытый текст и причину только администратору. */
@Injectable()
export class CommentsService {
  constructor(
    @Inject(COMMENTS_REPOSITORY) private readonly comments: CommentsRepository,
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(ORGANIZATIONS_REPOSITORY)
    private readonly organizations: OrganizationsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
  ) {}

  /** Возвращает обсуждение публичного события, автору события и админу доступны остальные статусы. */
  async list(
    eventId: number,
    query: CommentsQueryDto,
    actor?: AuthenticatedUser,
  ): Promise<EventCommentPageDto> {
    const event = await this.requireEvent(eventId);
    const organizerIds = await this.organizerIds(event);
    if (
      !["published", "cancelled"].includes(event.status) &&
      actor?.role !== UserRole.Admin &&
      !organizerIds.has(actor?.id ?? -1)
    )
      throw ApiException.notFound("Мероприятие не найдено");
    const page = toPageRequest(query);
    const result = await this.comments.list(eventId, page);
    return {
      ...result,
      ...page,
      items: result.items.map((comment) =>
        this.toDto(comment, organizerIds, actor),
      ),
    };
  }

  /** Сохраняет вопрос или ответ первого уровня и уведомление адресату в одной транзакции. */
  async create(
    eventId: number,
    dto: CreateEventCommentDto,
    actor: AuthenticatedUser,
  ): Promise<EventCommentDto> {
    const event = await this.requireEvent(eventId);
    if (event.status !== "published")
      throw ApiException.conflict("Обсуждение закрыто");
    const parent =
      dto.parentId === undefined
        ? null
        : await this.comments.findById(dto.parentId);
    if (
      dto.parentId !== undefined &&
      (!parent || parent.eventId !== eventId || parent.parentId !== null)
    )
      throw ApiException.badRequest(
        "Можно ответить только на корневое сообщение этого мероприятия",
      );
    const comment = await this.transactions.run(async (tx) => {
      const saved = await tx.comments.create({
        eventId,
        authorUserId: actor.id,
        body: dto.body,
        parentId: parent?.id ?? null,
        createdAt: this.clock.now(),
      });
      if (parent && parent.authorUserId !== actor.id) {
        await this.notifications.notify(tx, {
          userIds: [parent.authorUserId],
          type: NotificationType.CommentReply,
          ...notificationText(NotificationType.CommentReply, {
            eventTitle: event.title,
          }),
          link: `/events/${eventId}`,
          payload: { eventId, commentId: saved.id, parentId: parent.id },
        });
      }
      return saved;
    });
    return this.toDto(comment, await this.organizerIds(event), actor);
  }

  /** Скрывает только выбранное сообщение, сохраняя ответы и причину для администратора. */
  async hide(
    commentId: number,
    reason: string,
    actor: AuthenticatedUser,
  ): Promise<EventCommentDto> {
    const comment = await this.comments.hide(
      commentId,
      actor.id,
      reason,
      this.clock.now(),
    );
    const event = await this.requireEvent(comment.eventId);
    return this.toDto(comment, await this.organizerIds(event), actor);
  }

  /** Удаляет текст собственного сообщения, сохраняя место в обсуждении и ответы. */
  async deleteOwn(
    eventId: number,
    commentId: number,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.comments.deleteOwn(
      eventId,
      commentId,
      actor.id,
      this.clock.now(),
    );
  }

  /** Возвращает сообщение без данных скрытия, сохраняя удаление автором и ответы. */
  async restore(
    commentId: number,
    actor: AuthenticatedUser,
  ): Promise<EventCommentDto> {
    const comment = await this.comments.restore(commentId);
    const event = await this.requireEvent(comment.eventId);
    return this.toDto(comment, await this.organizerIds(event), actor);
  }

  private async requireEvent(id: number): Promise<ActivityEvent> {
    const event = await this.events.findById(id);
    if (!event) throw ApiException.notFound("Мероприятие не найдено");
    return event;
  }

  private async organizerIds(event: ActivityEvent): Promise<Set<number>> {
    const ids = new Set([event.organizerUserId]);
    const organizationId = (
      event as ActivityEvent & { organizationId?: number | null }
    ).organizationId;
    if (organizationId != null) {
      const organization = await this.organizations.findById(organizationId);
      if (organization) ids.add(organization.accountId);
    }
    return ids;
  }

  private toDto(
    comment: EventComment,
    organizerIds: Set<number>,
    actor?: AuthenticatedUser,
  ): EventCommentDto {
    return {
      id: comment.id,
      eventId: comment.eventId,
      parentId: comment.parentId,
      author: {
        id: comment.authorUserId,
        name: comment.author?.name ?? "Удалённый пользователь",
      },
      isOrganizer: organizerIds.has(comment.authorUserId),
      body:
        comment.status === CommentStatus.Hidden &&
        actor?.role !== UserRole.Admin
          ? null
          : comment.deletedAt
            ? "Сообщение удалено автором"
            : comment.body,
      status: comment.status,
      ...(actor?.role === UserRole.Admin
        ? { hiddenReason: comment.hiddenReason }
        : {}),
      createdAt: comment.createdAt.toISOString(),
    };
  }
}
