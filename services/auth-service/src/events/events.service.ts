import { applyEventTemplate } from "./event-template";
import { createHash } from "node:crypto";
import { SpecialGroupsService } from "../special-groups/special-groups.service";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import {
  PARTICIPATIONS_REPOSITORY,
  ParticipationsRepository,
} from "../participations/participations.repository";
import { ParticipationStatus } from "../participations/participation-status.enum";
import {
  TRANSACTION_RUNNER,
  TransactionalRepositories,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { Sport } from "../sports/sport.entity";
import { UserRole } from "../users/user-role.enum";
import { ActivityEvent } from "./activity-event.entity";
import { ActivityFormat, EventStatus } from "./activity-format";
import {
  CancelEventDto,
  CreateEventDto,
  UpdateEventDto,
  DuplicateEventDto,
  DuplicateEventSeriesDto,
} from "./dto/event-input.dto";
import { ListEventsQueryDto, OwnEventsQueryDto } from "./dto/event-query.dto";
import { EventDto, EventPageDto } from "./dto/event.dto";
import { requireFutureStart, resolveEventValues } from "./event-rules";
import { projectEvent } from "./event-projection";
import { EVENTS_REPOSITORY, EventsRepository } from "./events.repository";
import { EventFilter, EventSort } from "./events.types";
import { ParticipationsService } from "../participations/participations.service";
import { EventDetailsDto } from "../participations/dto/participation.dto";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import { notifyEventParticipants } from "../notifications/notify-event-participants";

/** Публикует бесплатные встречи, проверяя авторство, допуск организации и ограничения записи. */
@Injectable()
export class EventsService {
  constructor(
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(PARTICIPATIONS_REPOSITORY)
    private readonly participations: ParticipationsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
    private readonly registrations: ParticipationsService,
    @Optional() private readonly specialGroups?: SpecialGroupsService,
  ) {}

  /** Создаёт спорт при необходимости и сразу публикует встречу в одной транзакции. */
  async create(
    dto: CreateEventDto,
    actor: AuthenticatedUser,
    source?: ActivityEvent,
  ): Promise<EventDto> {
    const event = await this.transactions.run((repos) =>
      this.createInTransaction(repos, dto, actor, source),
    );
    return this.project(event, actor.id, true);
  }

  private async createInTransaction(
    repos: TransactionalRepositories,
    dto: CreateEventDto,
    actor: AuthenticatedUser,
    source?: ActivityEvent,
  ): Promise<ActivityEvent> {
    if (![UserRole.User, UserRole.Organization].includes(actor.role))
      throw ApiException.forbidden(
        "Администратор не может создавать мероприятия",
      );
    let organizationId: number | null = null;
    if (actor.role === UserRole.Organization) {
      const candidate = await repos.organizations.findByAccountId(actor.id);
      const organization = candidate
        ? await repos.organizations.findById(candidate.id, {
            forUpdate: true,
          })
        : null;
      if (!organization || organization.status !== OrganizationStatus.Approved)
        throw ApiException.forbidden(
          "Организация ещё не допущена к публикации",
        );
      organizationId = organization.id;
    }
    const sport = await this.resolveSport(repos, dto, actor);
    const applied = applyEventTemplate(dto, sport, source);
    const values = resolveEventValues(
      { ...applied.input, sportId: sport.id },
      sport.isAdminDefined ? sport.defaultFormat : ActivityFormat.OpenGroup,
      source,
    );
    await this.validateSpecialGroup(values.specialGroupId);
    values.templateSnapshot = applied.snapshot;
    values.seriesSourceEventId = source?.id ?? null;
    requireFutureStart(values.startsAt, this.clock.now());
    return repos.events.create(values, actor.id, organizationId);
  }

  /** Повторяет настройки автора без участников и обсуждений, сохраняя длительность при необходимости. */
  async duplicate(
    id: number,
    actor: AuthenticatedUser,
    dto: DuplicateEventDto,
  ): Promise<EventDto> {
    const source = await this.events.findById(id);
    if (!source) throw ApiException.notFound("Мероприятие не найдено");
    if (source.organizerUserId !== actor.id)
      throw ApiException.forbidden("Нет доступа к событию");
    const duration = source.endsAt
      ? source.endsAt.getTime() - source.startsAt.getTime()
      : null;
    const start = new Date(dto.startsAt);
    const endsAt =
      dto.endsAt !== undefined
        ? dto.endsAt
        : duration !== null && Number.isFinite(start.getTime())
          ? new Date(start.getTime() + duration).toISOString()
          : null;
    return this.create(
      { sportId: source.sportId, startsAt: dto.startsAt, endsAt },
      actor,
      source,
    );
  }

  /** Создаёт все копии в одной транзакции и сохраняет результат для повторной отправки. */
  async duplicateSeries(
    id: number,
    actor: AuthenticatedUser,
    dto: DuplicateEventSeriesDto,
  ): Promise<EventDto[]> {
    if (![UserRole.User, UserRole.Organization].includes(actor.role))
      throw ApiException.forbidden(
        "Администратор не может создавать мероприятия",
      );
    const dates = dto.startsAt.map((value) => new Date(value));
    if (
      dates.length < 1 ||
      dates.length > 12 ||
      dates.some(
        (date, index) =>
          !Number.isFinite(date.getTime()) ||
          (index > 0 && date <= dates[index - 1]!),
      )
    )
      throw ApiException.badRequest(
        "Укажите от 1 до 12 различных дат по возрастанию",
      );
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify({
          id,
          startsAt: dates.map((date) => date.toISOString()),
        }),
      )
      .digest("hex");
    const events = await this.transactions.run(async (repos) => {
      const previous = await repos.events.findDuplication(
        actor.id,
        dto.requestId,
      );
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw ApiException.conflict(
            "Этот запрос уже использован с другими датами",
          );
        return Promise.all(
          previous.eventIds.map(async (eventId) => {
            const event = await repos.events.findById(eventId);
            if (!event)
              throw ApiException.conflict(
                "Созданное мероприятие больше недоступно",
              );
            return event;
          }),
        );
      }
      const source = await repos.events.findById(id, true);
      if (!source) throw ApiException.notFound("Мероприятие не найдено");
      if (source.organizerUserId !== actor.id)
        throw ApiException.forbidden("Нет доступа к событию");
      const duration = source.endsAt
        ? source.endsAt.getTime() - source.startsAt.getTime()
        : null;
      const created: ActivityEvent[] = [];
      for (const date of dates) {
        created.push(
          await this.createInTransaction(
            repos,
            {
              sportId: source.sportId,
              startsAt: date.toISOString(),
              endsAt:
                duration === null
                  ? null
                  : new Date(date.getTime() + duration).toISOString(),
            },
            actor,
            source,
          ),
        );
      }
      await repos.events.saveDuplication({
        organizerUserId: actor.id,
        requestId: dto.requestId,
        fingerprint,
        eventIds: created.map((event) => event.id),
      });
      return created;
    });
    return Promise.all(
      events.map((event) => this.project(event, actor.id, true)),
    );
  }

  /** Читает опубликованную/отменённую карточку; токен открывает закрытые сведения только автору. */
  async publicCard(
    id: number,
    actor?: AuthenticatedUser,
  ): Promise<EventDetailsDto> {
    const event = await this.events.findById(id);
    if (
      !event ||
      ![EventStatus.Published, EventStatus.Cancelled].includes(event.status)
    )
      throw ApiException.notFound("Мероприятие не найдено");
    return this.registrations.details(
      event,
      await this.project(event, actor?.id, true),
      actor,
    );
  }

  /** Отделяет публичную выдачу от полной истории автора, включая причины снятия. */
  async list(
    dto: ListEventsQueryDto | OwnEventsQueryDto,
    ownerId?: number,
  ): Promise<EventPageDto> {
    const filter = this.filter(dto);
    const result = await this.events.list(filter, ownerId);
    return {
      items: await Promise.all(
        result.items.map((e) =>
          this.project(e, ownerId, ownerId !== undefined),
        ),
      ),
      total: result.total,
      page: filter.page,
      limit: filter.limit,
    };
  }

  /** Меняет встречу до начала и уведомляет активных участников в той же транзакции. */
  async update(
    id: number,
    actor: AuthenticatedUser,
    version: number,
    dto: UpdateEventDto,
  ): Promise<EventDto> {
    return this.project(
      await this.updateEvent(id, actor, version, dto, false),
      actor.id,
      true,
    );
  }

  /** Применяет те же ограничения для администратора и уведомляет также автора встречи. */
  async updateByModerator(
    id: number,
    actor: AuthenticatedUser,
    version: number,
    dto: UpdateEventDto,
  ): Promise<ActivityEvent> {
    if (actor.role !== UserRole.Admin)
      throw ApiException.forbidden("Нет доступа к изменению мероприятия");
    return this.updateEvent(id, actor, version, dto, true);
  }

  private async updateEvent(
    id: number,
    actor: AuthenticatedUser,
    version: number,
    dto: UpdateEventDto,
    byModerator: boolean,
  ): Promise<ActivityEvent> {
    if (Object.values(dto).every((v) => v === undefined))
      throw ApiException.badRequest("Передайте хотя бы одно изменяемое поле");
    const event = await this.transactions.run(async (repos) => {
      const updated = await repos.events.mutate(
        id,
        byModerator ? null : actor.id,
        version,
        async (current) => {
          if (
            [EventStatus.Unpublished, EventStatus.Deleted].includes(
              current.status,
            )
          )
            throw ApiException.conflict("Мероприятие снято модератором");
          if (current.status !== EventStatus.Published)
            throw ApiException.conflict(
              "Изменять можно только опубликованное мероприятие",
            );
          if (this.clock.now() >= current.startsAt)
            throw ApiException.conflict(
              "Мероприятие уже началось — изменить нельзя",
            );
          const sport = await this.resolveSport(
            repos,
            dto,
            actor,
            current.sportId,
          );
          const applied = applyEventTemplate(dto, sport, current);
          const values = resolveEventValues(
            { ...applied.input, sportId: sport.id },
            sport.isAdminDefined
              ? sport.defaultFormat
              : ActivityFormat.OpenGroup,
            current,
          );
          await this.validateSpecialGroup(
            values.specialGroupId,
            current.specialGroupId,
          );
          values.templateSnapshot = applied.snapshot;
          requireFutureStart(values.startsAt, this.clock.now());
          if (
            (values.format !== current.format ||
              values.registrationMode !== current.registrationMode ||
              values.teamCount !== current.teamCount ||
              values.teamSize !== current.teamSize ||
              JSON.stringify(values.roles) !== JSON.stringify(current.roles)) &&
            (await repos.participations.countConfirmed(id)) > 0
          )
            throw ApiException.conflict(
              "После подтверждения участников формат и режим записи менять нельзя",
            );
          return { ...current, ...values };
        },
      );
      const type = byModerator
        ? NotificationType.EventEditedByModerator
        : NotificationType.EventChanged;
      const excludedUserIds = [actor.id];
      if (byModerator) {
        const organizerId = updated.organizerUserId;
        excludedUserIds.push(organizerId);
        await this.notifications.notify(repos, {
          userIds: [organizerId],
          type,
          ...notificationText(type, { eventTitle: updated.title }),
          link: `/my-events/${id}`,
          payload: { eventId: id },
        });
      }
      await notifyEventParticipants(
        repos,
        this.notifications,
        updated,
        type,
        excludedUserIds,
      );
      return updated;
    });
    return event;
  }

  /** Отменяет встречу вместе с уведомлениями; повтор с актуальным ETag не создаёт дублей. */
  async cancel(
    id: number,
    actor: AuthenticatedUser,
    version: number,
    dto: CancelEventDto,
  ): Promise<EventDto> {
    const event = await this.transactions.run(async (repos) => {
      const cancelled = await repos.events.mutate(
        id,
        actor.id,
        version,
        (current) => {
          if (
            [EventStatus.Unpublished, EventStatus.Deleted].includes(
              current.status,
            )
          )
            throw ApiException.conflict("Мероприятие снято модератором");
          if (current.status === EventStatus.Cancelled) return current;
          if (current.status !== EventStatus.Published)
            throw ApiException.conflict(
              "Отменить можно только опубликованное мероприятие",
            );
          return {
            ...current,
            status: EventStatus.Cancelled,
            cancelReason: dto.reason ?? null,
            cancelledAt: this.clock.now(),
          };
        },
      );
      if (cancelled.version !== version)
        await notifyEventParticipants(
          repos,
          this.notifications,
          cancelled,
          NotificationType.EventCancelled,
          [actor.id],
        );
      return cancelled;
    });
    return this.project(event, actor.id, true);
  }

  private async project(
    event: ActivityEvent,
    viewerId?: number,
    privateAllowed = false,
  ): Promise<EventDto> {
    const confirmed = await this.participations.listConfirmed(event.id);
    const pending =
      viewerId === event.organizerUserId
        ? (
            await this.participations.list({
              eventId: event.id,
              status: ParticipationStatus.Pending,
              page: 1,
              limit: 1,
            })
          ).total
        : 0;
    return projectEvent(event, confirmed, this.clock.now(), {
      pendingCount: pending,
      privateInfo:
        privateAllowed && viewerId === event.organizerUserId
          ? event.privateInfo
          : null,
    });
  }

  private async validateSpecialGroup(
    id: number | null,
    existingId?: number | null,
  ): Promise<void> {
    if (id === null) return;
    if (!this.specialGroups)
      throw ApiException.badRequest("Специальная группа недоступна");
    await this.specialGroups.validateSelection(id, existingId);
  }

  private async resolveSport(
    repos: TransactionalRepositories,
    dto: CreateEventDto | UpdateEventDto,
    actor: AuthenticatedUser,
    fallback?: number,
  ): Promise<Sport> {
    if (dto.sportId !== undefined && dto.customSportName !== undefined)
      throw ApiException.badRequest(
        "Укажите вид спорта или свой вариант, но не оба",
      );
    if (dto.customSportName !== undefined)
      return repos.sports.findOrCreateCustom(dto.customSportName, actor.id);
    const id = dto.sportId ?? fallback;
    if (id === undefined)
      throw ApiException.badRequest("Укажите вид спорта или свой вариант");
    const sport = await repos.sports.findById(id);
    if (!sport) throw ApiException.badRequest("Указан неизвестный вид спорта");
    return sport;
  }

  private filter(dto: ListEventsQueryDto | OwnEventsQueryDto): EventFilter {
    const from = dto.from === undefined ? undefined : new Date(dto.from);
    const to = dto.to === undefined ? undefined : new Date(dto.to);
    if (
      (from && !Number.isFinite(from.getTime())) ||
      (to && !Number.isFinite(to.getTime())) ||
      (from && to && from >= to)
    )
      throw ApiException.badRequest("Некорректный интервал поиска");
    let near: EventFilter["near"];
    if (dto.near !== undefined) {
      if (!/^[+-]?(?:\d+(?:\.\d+)?),[+-]?(?:\d+(?:\.\d+)?)$/.test(dto.near))
        throw ApiException.badRequest("near: ожидается широта,долгота");
      const [latitude, longitude] = dto.near.split(",").map(Number);
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180
      )
        throw ApiException.badRequest("Некорректные координаты поиска");
      near = { latitude, longitude };
    }
    if (
      !near &&
      (dto.radiusKm !== undefined || dto.sort === EventSort.Distance)
    )
      throw ApiException.badRequest(
        "Для радиуса и сортировки по расстоянию укажите near",
      );
    return {
      level: dto.level,
      beginnerFriendly: dto.beginnerFriendly,
      hasSpots: dto.hasSpots,
      near,
      radiusKm: dto.radiusKm,
      sort: dto.sort,
      search: dto.search?.trim() || undefined,
      specialGroupId: dto.specialGroupId,
      sportId: dto.sportId,
      format: dto.format,
      registrationMode: dto.registrationMode,
      locationType: dto.locationType,
      organizationId: dto.organizationId,
      organizerUserId: dto.organizerUserId,
      scope: dto.scope,
      now: this.clock.now(),
      from,
      to,
      id: "id" in dto ? dto.id : undefined,
      page: dto.page ?? 1,
      limit: dto.limit ?? 20,
    };
  }
}
