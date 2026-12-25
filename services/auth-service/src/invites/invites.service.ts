import { Inject, Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { RegistrationMode } from "../events/activity-format";
import { ActivityEvent } from "../events/activity-event.entity";
import { EventDto } from "../events/dto/event.dto";
import { eventEndsAt, eventJoinState } from "../events/event-rules";
import { JoinState } from "../events/events.types";
import {
  EVENTS_REPOSITORY,
  EventsRepository,
} from "../events/events.repository";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";
import { ParticipationDto } from "../participations/dto/participation.dto";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { canJoin } from "../participations/participation-rules";
import {
  selectParticipationPlace,
  validateParticipationPlace,
} from "../participations/participation-place";
import {
  PublicParticipant,
  PARTICIPATIONS_REPOSITORY,
  ParticipationsRepository,
} from "../participations/participations.repository";
import {
  TRANSACTION_RUNNER,
  TransactionalRepositories,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { UserRole } from "../users/user-role.enum";
import { EventInvite } from "./event-invite.entity";
import {
  AcceptInviteDto,
  CreateInvitationDto,
  CreateInviteDto,
  InviteDto,
  InvitePreviewDto,
  InviteState,
} from "./invite.dto";
import {
  INVITES_REPOSITORY,
  InvitesRepository,
  NewInvite,
} from "./invites.repository";

const ACTIVE_PARTICIPATION: ReadonlySet<ParticipationStatus> = new Set([
  ParticipationStatus.Pending,
  ParticipationStatus.Confirmed,
  ParticipationStatus.Waitlisted,
]);
const LABEL_MAX_LENGTH = 100;

/** Выдаёт и принимает личные приглашения с проверкой срока, квоты и мест под блокировкой мероприятия. */
@Injectable()
export class InvitesService {
  constructor(
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(INVITES_REPOSITORY) private readonly invites: InvitesRepository,
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(PARTICIPATIONS_REPOSITORY)
    private readonly participations: ParticipationsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
  ) {}

  /** Создаёт ссылку с проверенной привязкой к команде/роли без резервирования мест. */
  async create(
    id: number,
    dto: CreateInviteDto,
    actor: AuthenticatedUser,
  ): Promise<InviteDto> {
    const invite = await this.transactions.run(async (repos) => {
      const event = await this.owned(repos.events, id, actor, true);
      if (eventJoinState(event, this.clock.now()) === JoinState.Closed)
        throw ApiException.conflict("Запись закрыта");
      const place = validateParticipationPlace(event, dto);
      const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
      const end = eventEndsAt(event);
      if (
        expiresAt &&
        (!Number.isFinite(expiresAt.getTime()) ||
          expiresAt <= this.clock.now() ||
          expiresAt > end)
      )
        throw ApiException.badRequest(
          "Срок приглашения должен быть в будущем и не позже окончания мероприятия",
        );
      return this.issue(repos, {
        eventId: id,
        label: dto.label ?? null,
        ...place,
        maxUses: dto.maxUses ?? 1,
        expiresAt,
        createdByUserId: actor.id,
      });
    });
    return this.toDto(invite);
  }

  /**
   * Адресное приглашение подходящего человека (E3): одноразовая ссылка без
   * срока (действует, пока открыта запись) и уведомление `invitation_received`
   * со ссылкой на неё. Повторно пригласить того же человека нельзя.
   *
   * @throws ApiException 404 — мероприятия или участника нет
   * @throws ApiException 403 — приглашает не автор
   * @throws ApiException 400 — себя, команда или роль не из мероприятия
   * @throws ApiException 409 — запись закрыта, уже приглашён, уже записан или заблокирован
   */
  async invite(
    id: number,
    dto: CreateInvitationDto,
    actor: AuthenticatedUser,
  ): Promise<InviteDto> {
    const invite = await this.transactions.run(async (repos) => {
      const event = await this.owned(repos.events, id, actor, true);
      this.assertPublic(event);
      if (dto.userId === actor.id)
        throw ApiException.badRequest("Нельзя пригласить себя");
      const user = await repos.users.findById(dto.userId);
      if (!user || user.role !== UserRole.User)
        throw ApiException.notFound("Участник не найден");
      if (eventJoinState(event, this.clock.now()) === JoinState.Closed)
        throw ApiException.conflict("Запись закрыта");
      const place = validateParticipationPlace(event, dto);
      if (await repos.eventBans.find(event.id, user.id))
        throw ApiException.conflict(
          "Участник заблокирован на этом мероприятии",
        );
      const existing = await repos.participations.findByEventAndUser(
        event.id,
        user.id,
      );
      if (existing && ACTIVE_PARTICIPATION.has(existing.status))
        throw ApiException.conflict("Участник уже записан на мероприятие");
      if (
        await repos.notifications.existsForEvent(
          user.id,
          NotificationType.InvitationReceived,
          event.id,
        )
      )
        throw ApiException.conflict("Этого участника уже пригласили");
      const created = await this.issue(repos, {
        eventId: event.id,
        label: `Приглашение: ${user.name}`.slice(0, LABEL_MAX_LENGTH),
        ...place,
        maxUses: 1,
        expiresAt: null,
        createdByUserId: actor.id,
      });
      await this.notifications.notify(repos, {
        userIds: [user.id],
        type: NotificationType.InvitationReceived,
        ...notificationText(NotificationType.InvitationReceived, {
          eventTitle: event.title,
        }),
        link: `/invite/${created.token}`,
        payload: { eventId: event.id, inviteId: created.id },
      });
      return created;
    });
    return this.toDto(invite);
  }

  /** Показывает автору ссылки, счётчики и вычисляемое состояние. */
  async list(id: number, actor: AuthenticatedUser): Promise<InviteDto[]> {
    await this.owned(this.events, id, actor);
    return (await this.invites.list(id)).map((invite) => this.toDto(invite));
  }

  /** Отзывает ссылку без удаления истории использования и без повторного изменения времени отзыва. */
  async revoke(
    id: number,
    inviteId: number,
    actor: AuthenticatedUser,
  ): Promise<void> {
    await this.transactions.run(async (repos) => {
      await this.owned(repos.events, id, actor, true);
      const invite = await repos.invites.findById(inviteId);
      if (!invite || invite.eventId !== id)
        throw ApiException.notFound("Приглашение не найдено");
      if (!invite.revokedAt)
        await repos.invites.update(inviteId, {
          usedCount: invite.usedCount,
          revokedAt: this.clock.now(),
        });
    });
  }

  /** Показывает публичную привязку и доступность мест без закрытой информации и данных участника. */
  async preview(token: string): Promise<InvitePreviewDto> {
    const invite = await this.byToken(this.invites, token);
    const event = await this.events.findById(invite.eventId);
    this.assertPublic(event);
    const card = EventDto.fromEntity(event);
    const {
      id,
      title,
      status,
      format,
      registrationMode,
      startsAt,
      endsAt,
      locationType,
      location,
      onlinePlatform,
      allowLateJoin,
      sport,
      organizer,
      organization,
      cancelReason,
      moderationReason,
    } = card;
    let invalidReason = this.invalidReason(invite);
    const joinState = eventJoinState(event, this.clock.now());
    if (!invalidReason && joinState === JoinState.Closed)
      invalidReason = "Запись закрыта";
    const confirmed = await this.participations.listConfirmed(event.id);
    if (!invalidReason) {
      if (
        event.maxParticipants !== null &&
        confirmed.length >= event.maxParticipants
      )
        invalidReason = "Мест нет";
      else {
        try {
          this.invitePlace(event, invite, confirmed);
        } catch (error) {
          if (!(error instanceof ApiException) || error.getStatus() !== 409)
            throw error;
          invalidReason = error.message;
        }
      }
    }
    const team = event.teams?.find((item) => item.id === invite.teamId);
    const slot = event.roleSlots?.find((item) => item.id === invite.roleSlotId);
    return {
      valid: invalidReason === null,
      invalidReason,
      label: invite.label,
      event: {
        id,
        title,
        status,
        format,
        registrationMode,
        startsAt,
        endsAt,
        locationType,
        location,
        onlinePlatform,
        allowLateJoin,
        sport,
        organizer,
        organization,
        cancelReason,
        moderationReason,
        joinState,
      },
      team: team
        ? {
            id: team.id,
            name: team.name,
            capacity: team.capacity,
            taken: confirmed.filter((p) => p.teamId === team.id).length,
            captain: team.captain
              ? { id: team.captain.id, name: team.captain.name }
              : null,
            lookingFor: team.lookingFor,
          }
        : null,
      roleSlot: slot
        ? {
            id: slot.id,
            name: slot.name,
            code: slot.code,
            capacity: slot.capacity,
            teamId: slot.teamId,
            taken: confirmed.filter((p) => p.roleSlotId === slot.id).length,
          }
        : null,
    };
  }

  /** Подтверждает участие и расходует одно использование атомарно; повторный вход обновляет createdAt, сохраняя id. */
  async accept(
    token: string,
    dto: AcceptInviteDto,
    actor: AuthenticatedUser,
  ): Promise<ParticipationDto> {
    const participation = await this.transactions.run(async (repos) => {
      const lookup = await this.byToken(repos.invites, token);
      const event = await repos.events.findById(lookup.eventId, true);
      this.assertPublic(event);
      const invite = await this.byToken(repos.invites, token);
      const invalid = this.invalidReason(invite);
      if (invalid) throw ApiException.conflict(invalid);
      const existing = await repos.participations.findByEventAndUser(
        event.id,
        actor.id,
      );
      const confirmed = await repos.participations.listConfirmed(event.id);
      const result = canJoin({
        event: {
          ...event,
          registrationMode: RegistrationMode.Free,
          waitlistEnabled: false,
          durationMinutes: 60,
        },
        user: actor,
        existing,
        banned: (await repos.eventBans.find(event.id, actor.id)) !== null,
        confirmedCount: confirmed.length,
        now: this.clock.now(),
      });
      if (!result.ok) throw new ApiException(result.code, result.message);
      const place = this.invitePlace(event, invite, confirmed);
      const values = {
        status: result.nextStatus,
        ...place,
        message: null,
        answer: null,
        decisionReason: null,
        decidedByUserId: invite.createdByUserId,
        decidedAt: this.clock.now(),
        inviteId: invite.id,
        firstTime: dto.firstTime ?? false,
        meetRequest: dto.meetRequest ?? false,
      };
      const saved = existing
        ? await repos.participations.update(existing.id, {
            ...values,
            createdAt: this.clock.now(),
          })
        : await repos.participations.create({
            ...values,
            eventId: event.id,
            userId: actor.id,
          });
      await repos.invites.update(invite.id, {
        usedCount: invite.usedCount + 1,
        revokedAt: invite.revokedAt,
      });
      return saved;
    });
    return ParticipationDto.fromEntity(participation);
  }

  private issue(
    repos: TransactionalRepositories,
    data: Omit<NewInvite, "token">,
  ): Promise<EventInvite> {
    return repos.invites.create({
      ...data,
      token: randomBytes(32).toString("base64url"),
    });
  }

  private invitePlace(
    event: ActivityEvent,
    invite: EventInvite,
    confirmed: PublicParticipant[],
  ) {
    try {
      return selectParticipationPlace(event, invite, confirmed, true);
    } catch (error) {
      if (error instanceof ApiException && error.getStatus() === 400)
        throw ApiException.conflict(
          "Команда или роль приглашения больше недоступна",
        );
      throw error;
    }
  }

  private state(invite: EventInvite): InviteState {
    if (invite.revokedAt) return InviteState.Revoked;
    if (invite.expiresAt && invite.expiresAt <= this.clock.now())
      return InviteState.Expired;
    if (invite.usedCount >= invite.maxUses) return InviteState.Exhausted;
    return InviteState.Active;
  }

  private invalidReason(invite: EventInvite): string | null {
    switch (this.state(invite)) {
      case InviteState.Revoked:
        return "Ссылка отозвана";
      case InviteState.Expired:
        return "Срок действия ссылки истёк";
      case InviteState.Exhausted:
        return "Ссылка уже использована";
      case InviteState.Active:
        return null;
    }
  }

  private toDto(invite: EventInvite): InviteDto {
    const {
      id,
      eventId,
      token,
      label,
      teamId,
      roleSlotId,
      maxUses,
      usedCount,
    } = invite;
    return {
      id,
      eventId,
      token,
      url: `/invite/${token}`,
      label,
      teamId,
      roleSlotId,
      maxUses,
      usedCount,
      expiresAt: invite.expiresAt?.toISOString() ?? null,
      revokedAt: invite.revokedAt?.toISOString() ?? null,
      createdAt: invite.createdAt.toISOString(),
      state: this.state(invite),
    };
  }

  private async owned(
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

  private async byToken(
    invites: InvitesRepository,
    token: string,
  ): Promise<EventInvite> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token))
      throw ApiException.notFound("Приглашение не найдено");
    const invite = await invites.findByToken(token);
    if (!invite) throw ApiException.notFound("Приглашение не найдено");
    return invite;
  }

  private assertPublic(
    event: ActivityEvent | null,
  ): asserts event is ActivityEvent {
    if (!event || !["published", "cancelled"].includes(event.status))
      throw ApiException.notFound("Мероприятие не найдено");
  }
}
