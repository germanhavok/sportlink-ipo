import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { ActivityEvent } from "../events/activity-event.entity";
import { EventDto } from "../events/dto/event.dto";
import { eventJoinState } from "../events/event-rules";
import {
  EVENTS_REPOSITORY,
  EventsRepository,
} from "../events/events.repository";
import {
  TRANSACTION_RUNNER,
  TransactionalRepositories,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { USERS_REPOSITORY, UsersRepository } from "../users/users.repository";
import {
  JoinEventDto,
  MyParticipationsQueryDto,
  ParticipationQueryDto,
} from "./dto/participation-input.dto";
import {
  EventDetailsDto,
  MyParticipationPageDto,
  ParticipantDto,
  PublicParticipantDto,
  ParticipationDto,
  OrganizerParticipationDto,
  ParticipationPageDto,
} from "./dto/participation.dto";
import {
  canApprove,
  canCancel,
  canJoin,
  canReject,
  canRemove,
  ParticipationEvent,
  ParticipationRuleResult,
} from "./participation-rules";
import {
  PARTICIPATIONS_REPOSITORY,
  ParticipationsRepository,
} from "./participations.repository";
import { BanEventUserDto, EventBanDto } from "./dto/event-ban.dto";
import { ParticipationStatus } from "./participation-status.enum";
import {
  NO_PLACES_MESSAGE,
  ROLE_REQUIRED_MESSAGE,
  selectParticipationPlace,
  validateParticipationPlace,
} from "./participation-place";
import {
  ActivityFormat,
  EventStatus,
  RegistrationMode,
} from "../events/activity-format";
import { EventTeamDto } from "../events/dto/event.dto";
import { CreateEventTeamDto, UpdateEventTeamDto } from "./dto/event-team.dto";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import { EventParticipation } from "./event-participation.entity";
import {
  FEEDBACK_REPOSITORY,
  FeedbackRepository,
} from "../recommendations/feedback.repository";

/** Выполняет переходы участия под блокировкой события и выдаёт только разрешённые проекции. */
@Injectable()
export class ParticipationsService {
  constructor(
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(PARTICIPATIONS_REPOSITORY)
    private readonly participations: ParticipationsRepository,
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
    @Inject(FEEDBACK_REPOSITORY) private readonly feedback: FeedbackRepository,
  ) {}

  /** Сохраняет запись с отметками новичка и просьбой встретить; уведомляет автора о заявке в той же транзакции. */
  async join(
    id: number,
    dto: JoinEventDto,
    actor: AuthenticatedUser,
  ): Promise<ParticipationDto> {
    const result = await this.transactions.run(async (repos) => {
      const event = await repos.events.findById(id, true);
      const existing = await repos.participations.findByEventAndUser(
        id,
        actor.id,
      );
      let status = this.nextStatus(
        canJoin({
          event: this.ruleEvent(event),
          existing,
          user: actor,
          banned: (await repos.eventBans.find(id, actor.id)) !== null,
          confirmedCount: await repos.participations.countConfirmed(id),
          now: this.clock.now(),
        }),
      );
      if (!event) throw ApiException.notFound("Мероприятие не найдено");
      let place = validateParticipationPlace(event, dto);
      if (status !== ParticipationStatus.Waitlisted) {
        try {
          place = selectParticipationPlace(
            event,
            dto,
            await repos.participations.listConfirmed(id),
            status === ParticipationStatus.Confirmed,
          );
        } catch (error) {
          if (
            !(error instanceof ApiException) ||
            ![NO_PLACES_MESSAGE, ROLE_REQUIRED_MESSAGE].includes(
              error.message,
            ) ||
            !event.waitlistEnabled ||
            status !== ParticipationStatus.Confirmed
          )
            throw error;
          status = ParticipationStatus.Waitlisted;
        }
      }
      const values = {
        status,
        ...place,
        message: dto.message ?? null,
        answer: dto.answer ?? null,
        decisionReason: null,
        decidedByUserId: null,
        decidedAt: null,
        inviteId: null,
        firstTime: dto.firstTime ?? false,
        meetRequest: dto.meetRequest ?? false,
      };
      const participation = existing
        ? await repos.participations.update(existing.id, {
            ...values,
            createdAt: this.clock.now(),
          })
        : await repos.participations.create({
            ...values,
            eventId: id,
            userId: actor.id,
          });
      if (participation.status === ParticipationStatus.Pending) {
        const organization =
          event.organizationId === null
            ? null
            : await repos.organizations.findById(event.organizationId);
        const recipientId = organization?.accountId ?? event.organizerUserId;
        if (recipientId !== actor.id)
          await this.notifications.notify(repos, {
            userIds: [recipientId],
            type: NotificationType.ApplicationReceived,
            ...notificationText(NotificationType.ApplicationReceived, {
              eventTitle: event.title,
            }),
            link: `/my-events/${id}`,
            payload: { eventId: id, participationId: participation.id },
          });
      }
      return this.toDto(participation, repos.participations);
    });
    return result;
  }

  /** Создаёт команду и подтверждённую запись капитана атомарно; повторный вход обновляет createdAt, сохраняя id. */
  async createTeam(
    id: number,
    dto: CreateEventTeamDto,
    actor: AuthenticatedUser,
  ): Promise<EventTeamDto> {
    const result = await this.transactions.run(async (repos) => {
      const event = await repos.events.findById(id, true);
      const existing = await repos.participations.findByEventAndUser(
        id,
        actor.id,
      );
      this.nextStatus(
        canJoin({
          event: event
            ? {
                ...this.ruleEvent(event)!,
                registrationMode: RegistrationMode.Free,
              }
            : null,
          existing,
          user: actor,
          banned: (await repos.eventBans.find(id, actor.id)) !== null,
          confirmedCount: await repos.participations.countConfirmed(id),
          now: this.clock.now(),
        }),
      );
      if (!event) throw ApiException.notFound("Мероприятие не найдено");
      if (event.format !== ActivityFormat.Team)
        throw ApiException.conflict(
          "Собрать команду можно только в командном формате",
        );
      if (event.teamCount !== null && event.teams.length >= event.teamCount)
        throw ApiException.conflict("Достигнут лимит команд");
      if (event.teams.some((team) => team.captainUserId === actor.id))
        throw ApiException.conflict("Вы уже капитан команды");
      const team = await repos.events.createTeam(event, {
        name: dto.name ?? `Команда ${event.teams.length + 1}`,
        lookingFor: dto.lookingFor ?? [],
        capacity: event.teamSize,
        captainUserId: actor.id,
      });
      const updated = await repos.events.findById(id);
      if (!updated) throw ApiException.notFound("Мероприятие не найдено");
      const place = selectParticipationPlace(
        updated,
        { teamId: team.id },
        await repos.participations.listConfirmed(id),
        true,
      );
      const values = {
        ...place,
        status: ParticipationStatus.Confirmed,
        message: null,
        answer: null,
        decisionReason: null,
        decidedByUserId: null,
        decidedAt: null,
        inviteId: null,
        firstTime: false,
        meetRequest: false,
      };
      const participation = existing
        ? await repos.participations.update(existing.id, {
            ...values,
            createdAt: this.clock.now(),
          })
        : await repos.participations.create({
            ...values,
            eventId: id,
            userId: actor.id,
          });
      return { team, participation };
    });
    return {
      id: result.team.id,
      name: result.team.name,
      capacity: result.team.capacity,
      taken: 1,
      captain: await this.participant(actor.id),
      lookingFor: result.team.lookingFor,
    };
  }

  /** Разрешает менять название и объявление только действующему капитану команды. */
  async updateTeam(
    id: number,
    teamId: number,
    dto: UpdateEventTeamDto,
    actor: AuthenticatedUser,
  ): Promise<EventTeamDto> {
    return this.transactions.run(async (repos) => {
      const event = await repos.events.findById(id, true);
      if (
        !event ||
        ![EventStatus.Published, EventStatus.Cancelled].includes(event.status)
      )
        throw ApiException.notFound("Мероприятие не найдено");
      const team = event.teams.find((item) => item.id === teamId);
      if (!team) throw ApiException.notFound("Команда не найдена");
      const membership = await repos.participations.findByEventAndUser(
        id,
        actor.id,
      );
      if (
        team.captainUserId !== actor.id ||
        membership?.status !== ParticipationStatus.Confirmed ||
        membership.teamId !== teamId
      )
        throw ApiException.forbidden(
          "Изменять команду может только её действующий капитан",
        );
      if (
        event.status !== EventStatus.Published ||
        this.clock.now().getTime() >=
          (event.endsAt?.getTime() ?? event.startsAt.getTime() + 3600000)
      )
        throw ApiException.conflict("Изменение команды закрыто");
      const changes = {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.lookingFor !== undefined ? { lookingFor: dto.lookingFor } : {}),
      };
      const updated = await repos.events.updateTeam(id, teamId, changes);
      return {
        id: teamId,
        name: updated.name,
        capacity: updated.capacity,
        lookingFor: updated.lookingFor,
        taken: (await repos.participations.listConfirmed(id)).filter(
          (p) => p.teamId === teamId,
        ).length,
        captain: await this.participant(actor.id),
      };
    });
  }

  /** Отменяет только собственную активную запись до начала мероприятия. */
  async cancel(id: number, actor: AuthenticatedUser): Promise<void> {
    await this.transactions.run(async (repos) => {
      const event = await repos.events.findById(id, true);
      const existing = await repos.participations.findByEventAndUser(
        id,
        actor.id,
      );
      const status = this.nextStatus(
        canCancel({
          event: this.ruleEvent(event),
          existing,
          user: actor,
          now: this.clock.now(),
        }),
      );
      if (!existing) throw ApiException.notFound("Запись не найдена");
      await repos.participations.update(existing.id, { status });
      if (existing.status === ParticipationStatus.Confirmed && event)
        await this.promoteWaitlist(repos, event);
    });
  }

  /** Принимает или отклоняет заявку с проверкой лимита и сохраняет уведомление вместе с решением. */
  async decide(
    id: number,
    pid: number,
    actor: AuthenticatedUser,
    approve: boolean,
    reason?: string,
  ): Promise<OrganizerParticipationDto> {
    const participation = await this.transactions.run(async (repos) => {
      const event = await this.ownedEvent(repos.events, id, actor, true);
      const existing = await repos.participations.findById(pid);
      if (!existing || existing.eventId !== id)
        throw ApiException.notFound("Запись не найдена");
      const context = { event: this.ruleEvent(event), existing, user: actor };
      const status = this.nextStatus(
        approve
          ? canApprove({
              ...context,
              confirmedCount: await repos.participations.countConfirmed(id),
              now: this.clock.now(),
              banned:
                (await repos.eventBans.find(id, existing.userId)) !== null,
            })
          : canReject(context),
      );
      const place = approve
        ? selectParticipationPlace(
            event,
            existing,
            await repos.participations.listConfirmed(id),
            true,
          )
        : {};
      const saved = await repos.participations.update(pid, {
        status,
        ...place,
        decisionReason: approve ? null : (reason ?? null),
        decidedByUserId: actor.id,
        decidedAt: this.clock.now(),
      });
      const type = approve
        ? NotificationType.ParticipationConfirmed
        : NotificationType.ParticipationRejected;
      if (saved.userId !== actor.id)
        await this.notifications.notify(repos, {
          userIds: [saved.userId],
          type,
          ...notificationText(type, {
            eventTitle: event.title,
            reason: saved.decisionReason,
          }),
          link: `/events/${id}`,
          payload: { eventId: id, participationId: pid },
        });
      return saved;
    });
    return {
      ...ParticipationDto.fromEntity(participation),
      user: await this.participant(participation.userId),
      inviteId: participation.inviteId,
    };
  }

  /** Исключает участника с причиной и сохраняет уведомление вместе с освобождением места. */
  async remove(
    id: number,
    pid: number,
    actor: AuthenticatedUser,
    reason: string,
  ): Promise<OrganizerParticipationDto> {
    const participation = await this.transactions.run(async (repos) => {
      const event = await this.ownedEvent(repos.events, id, actor, true);
      const existing = await repos.participations.findById(pid);
      if (!existing || existing.eventId !== id)
        throw ApiException.notFound("Запись не найдена");
      const status = this.nextStatus(
        canRemove({ event: this.ruleEvent(event), existing, user: actor }),
      );
      const saved = await repos.participations.update(pid, {
        status,
        decisionReason: reason,
        decidedByUserId: actor.id,
        decidedAt: this.clock.now(),
      });
      await this.notifyRemoval(repos, event, actor.id, saved);
      if (existing.status === ParticipationStatus.Confirmed)
        await this.promoteWaitlist(repos, event);
      return saved;
    });
    return {
      ...ParticipationDto.fromEntity(participation),
      user: await this.participant(participation.userId),
      inviteId: participation.inviteId,
    };
  }

  /** Блокирует участника, исключает активную запись и уведомляет в одной транзакции без дублей при повторе. */
  async ban(
    id: number,
    userId: number,
    actor: AuthenticatedUser,
    dto?: BanEventUserDto,
  ): Promise<EventBanDto> {
    const result = await this.transactions.run(async (repos) => {
      const event = await this.ownedEvent(repos.events, id, actor, true);
      const user = await repos.users.findById(userId);
      if (!user) throw ApiException.notFound("Участник не найден");
      const existingBan = await repos.eventBans.find(id, userId);
      const ban =
        existingBan ??
        (await repos.eventBans.create(id, userId, dto?.reason ?? null));
      const participation = await repos.participations.findByEventAndUser(
        id,
        userId,
      );
      const active =
        participation &&
        [
          ParticipationStatus.Pending,
          ParticipationStatus.Confirmed,
          ParticipationStatus.Waitlisted,
        ].includes(participation.status);
      if (active) {
        const removed = await repos.participations.update(participation.id, {
          status: ParticipationStatus.Removed,
          decisionReason: ban.reason,
          decidedByUserId: actor.id,
          decidedAt: this.clock.now(),
        });
        await this.notifyRemoval(repos, event, actor.id, removed);
        if (participation.status === ParticipationStatus.Confirmed)
          await this.promoteWaitlist(repos, event);
      }
      return {
        dto: {
          user: { id: user.id, name: user.name },
          reason: ban.reason,
          createdAt: ban.createdAt.toISOString(),
        },
        participationId: active ? participation.id : null,
      };
    });
    return result.dto;
  }

  /** Снимает только запрет записи; исключённый участник записывается заново сам. */
  async unban(
    id: number,
    userId: number,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.transactions.run(async (repos) => {
      await this.ownedEvent(repos.events, id, actor, true);
      await repos.eventBans.delete(id, userId);
    });
  }

  /** Возвращает блокировки с именами только автору мероприятия. */
  async bans(id: number, actor: AuthenticatedUser): Promise<EventBanDto[]> {
    return this.transactions.run(async (repos) => {
      await this.ownedEvent(repos.events, id, actor);
      const bans = await repos.eventBans.list(id);
      return Promise.all(
        bans.map(async (ban) => {
          const user = await repos.users.findById(ban.userId);
          if (!user) throw ApiException.notFound("Участник не найден");
          return {
            user: { id: user.id, name: user.name },
            reason: ban.reason,
            createdAt: ban.createdAt.toISOString(),
          };
        }),
      );
    });
  }

  /** Возвращает записи и оценки текущего пользователя, сохраняя непубличные события в истории. */
  async own(
    actor: AuthenticatedUser,
    query: MyParticipationsQueryDto,
  ): Promise<MyParticipationPageDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const result = await this.participations.list({
      userId: actor.id,
      status: query.status,
      scope: query.scope,
      now: this.clock.now(),
      page,
      limit,
    });
    const ratings = await this.feedback.listRatings(
      actor.id,
      result.items.map((p) => p.eventId),
    );
    const items = await Promise.all(
      result.items.map(async (p) => {
        const event = await this.events.findById(p.eventId);
        if (!event) throw ApiException.notFound("Мероприятие не найдено");
        const count = await this.participations.countConfirmed(event.id);
        return {
          ...(await this.toDto(p)),
          rating: ratings.get(p.eventId) ?? null,
          event: {
            ...EventDto.fromEntity(event),
            participantsCount: count,
            spotsLeft:
              event.maxParticipants === null
                ? null
                : Math.max(0, event.maxParticipants - count),
            joinState: eventJoinState(event, this.clock.now()),
          },
        };
      }),
    );
    return { items, total: result.total, page, limit };
  }

  /** Раскрывает заявки, ответы и профиль по виду спорта только владельцу; имена и интересы загружает батчем. */
  async roster(
    id: number,
    actor: AuthenticatedUser,
    query: ParticipationQueryDto,
  ): Promise<ParticipationPageDto> {
    const event = await this.ownedEvent(this.events, id, actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const result = await this.participations.list({
      eventId: id,
      status: query.status,
      page,
      limit,
    });
    const profiles = new Map(
      (
        await this.participations.participantProfiles(
          result.items.map((p) => p.userId),
          event.sportId,
        )
      ).map((profile) => [profile.id, profile]),
    );
    const items = await Promise.all(
      result.items.map(async (p) => {
        const profile = profiles.get(p.userId);
        if (!profile) throw ApiException.notFound("Участник не найден");
        return {
          ...(await this.toDto(p)),
          user: { id: profile.id, name: profile.name },
          inviteId: p.inviteId,
          level: profile.level,
          roleCodes: profile.roleCodes,
        };
      }),
    );
    return { items, total: result.total, page, limit };
  }

  /** Возвращает подтверждённых участников одной публичной проекцией без сообщений и логинов. */
  async publicParticipants(id: number): Promise<PublicParticipantDto[]> {
    const event = await this.events.findById(id);
    if (!event || !["published", "cancelled"].includes(event.status))
      throw ApiException.notFound("Мероприятие не найдено");
    return this.participations.listConfirmed(id);
  }

  /** Дополняет карточку записью и блокировкой текущего участника; чужие блокировки не раскрывает. */
  async details(
    event: ActivityEvent,
    card: EventDto,
    actor?: AuthenticatedUser,
  ): Promise<EventDetailsDto> {
    const mine = actor
      ? await this.participations.findByEventAndUser(event.id, actor.id)
      : null;
    return {
      ...card,
      isBanned: actor
        ? await this.transactions.run(
            async (repos) =>
              (await repos.eventBans.find(event.id, actor.id)) !== null,
          )
        : false,
      myParticipation: mine ? await this.toDto(mine) : null,
      privateInfo:
        actor &&
        (actor.id === event.organizerUserId ||
          mine?.status === ParticipationStatus.Confirmed)
          ? event.privateInfo
          : null,
    };
  }

  /** Переводит подходящих ожидающих под блокировкой события вместе с уведомлениями. */
  private async promoteWaitlist(
    repos: TransactionalRepositories,
    event: ActivityEvent,
  ): Promise<void> {
    if (
      event.status !== EventStatus.Published ||
      eventJoinState(event, this.clock.now()) === "closed"
    )
      return;
    const confirmed = await repos.participations.listConfirmed(event.id);
    for (const waiting of await repos.participations.listWaitlisted(event.id)) {
      if (
        event.maxParticipants !== null &&
        confirmed.length >= event.maxParticipants
      )
        break;
      let place;
      try {
        place = selectParticipationPlace(event, waiting, confirmed, true);
      } catch (error) {
        if (
          error instanceof ApiException &&
          [400, 409].includes(error.getStatus())
        )
          continue;
        throw error;
      }
      const user = await repos.users.findById(waiting.userId);
      if (!user) throw ApiException.notFound("Участник не найден");
      const saved = await repos.participations.update(waiting.id, {
        status: ParticipationStatus.Confirmed,
        ...place,
        decisionReason: null,
        decidedByUserId: null,
        decidedAt: this.clock.now(),
      });
      confirmed.push({ id: user.id, name: user.name, ...place });
      await this.notifications.notify(repos, {
        userIds: [user.id],
        type: NotificationType.WaitlistPromoted,
        ...notificationText(NotificationType.WaitlistPromoted, {
          eventTitle: event.title,
        }),
        link: `/events/${event.id}`,
        payload: { eventId: event.id, participationId: saved.id },
      });
    }
  }

  /** Собирает DTO участия, добавляя позицию в листе ожидания. */
  private async toDto(
    participation: EventParticipation,
    repository: ParticipationsRepository = this.participations,
  ): Promise<ParticipationDto> {
    const dto = ParticipationDto.fromEntity(participation);
    if (participation.status === ParticipationStatus.Waitlisted) {
      const queue = await repository.listWaitlisted(participation.eventId);
      const index = queue.findIndex((p) => p.id === participation.id);
      dto.waitlistPosition = index === -1 ? null : index + 1;
    }
    return dto;
  }

  private ruleEvent(event: ActivityEvent | null): ParticipationEvent | null {
    return event ? { ...event, durationMinutes: 60 } : null;
  }

  private nextStatus(result: ParticipationRuleResult): ParticipationStatus {
    if (!result.ok) throw new ApiException(result.code, result.message);
    return result.nextStatus;
  }

  private async ownedEvent(
    events: EventsRepository,
    id: number,
    actor: AuthenticatedUser,
    lock = false,
  ): Promise<ActivityEvent> {
    const event = await events.findById(id, lock);
    if (!event) throw ApiException.notFound("Мероприятие не найдено");
    if (event.organizerUserId !== actor.id)
      throw ApiException.forbidden("Нет доступа к мероприятию");
    return event;
  }

  private async participant(id: number): Promise<ParticipantDto> {
    const user = await this.users.findById(id);
    if (!user) throw ApiException.notFound("Участник не найден");
    return { id: user.id, name: user.name };
  }

  private async notifyRemoval(
    tx: TransactionalRepositories,
    event: ActivityEvent,
    actorId: number,
    participation: EventParticipation,
  ): Promise<void> {
    if (participation.userId === actorId) return;
    await this.notifications.notify(tx, {
      userIds: [participation.userId],
      type: NotificationType.ParticipationRemoved,
      ...notificationText(NotificationType.ParticipationRemoved, {
        eventTitle: event.title,
        reason: participation.decisionReason,
      }),
      link: `/events/${event.id}`,
      payload: { eventId: event.id, participationId: participation.id },
    });
  }
}
