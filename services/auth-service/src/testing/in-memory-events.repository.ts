import { distanceKm } from "../events/event-distance";
import { SkillLevel } from "../profiles/profile-enums";
import { EventSort, LocationType } from "../events/events.types";
import {
  compositionChanged,
  defaultTeamNames,
} from "../events/event-composition";
import { EventTeam, EventRoleSlot } from "../events/event-composition.entity";
import { ApiException } from "../common/api-exception";
import { Page, pageOffset } from "../common/pagination";
import { assertResourceVersion } from "../common/resource-version";
import { normalizeSearch } from "../common/search";
import { ActivityEvent } from "../events/activity-event.entity";
import { EventDuplication } from "../events/event-duplication.entity";
import { ActivityFormat, EventStatus } from "../events/activity-format";
import {
  EventsRepository,
  NewEventTeam,
  EventTeamChanges,
} from "../events/events.repository";
import { EventFilter, EventValues, EventScope } from "../events/events.types";
import type { InMemoryStore } from "./in-memory-persistence";

export type StoredEvent = Omit<
  ActivityEvent,
  "sport" | "organizer" | "organization" | "specialGroup"
>;

/** Повторяет хранение мероприятий без БД, загружая связи из общего состояния при чтении. */
export class InMemoryEventsRepository implements EventsRepository {
  constructor(
    private readonly store: InMemoryStore,
    private readonly inTransaction = false,
  ) {}

  /** Читает результат под общей блокировкой тестовой транзакции. */
  async findDuplication(
    organizerUserId: number,
    requestId: string,
  ): Promise<EventDuplication | null> {
    if (!this.inTransaction)
      throw new Error("Event duplication requires a transaction");
    return structuredClone(
      this.store.state.eventDuplications.find(
        (item) =>
          item.organizerUserId === organizerUserId &&
          item.requestId === requestId,
      ) ?? null,
    );
  }

  /** Сохраняет результат в состоянии, которое откатывается вместе с мероприятиями. */
  async saveDuplication(duplication: EventDuplication): Promise<void> {
    this.store.state.eventDuplications.push(structuredClone(duplication));
  }

  /** Возвращает событие любого статуса для проверки доступа к связанным данным. */
  async findById(id: number): Promise<ActivityEvent | null> {
    const event = this.store.state.events.find((item) => item.id === id);
    return event ? this.hydrate(event) : null;
  }

  async findPublic(id: number): Promise<ActivityEvent | null> {
    const event = this.store.state.events.find(
      (item) => item.id === id && item.status === EventStatus.Published,
    );
    return event ? this.hydrate(event) : null;
  }

  /** Фильтрует опубликованные или собственные записи; граница `to` исключается. */
  async list(
    filter: EventFilter,
    ownerId?: number,
  ): Promise<Page<ActivityEvent>> {
    return this.listFiltered(filter, ownerId);
  }

  private async listFiltered(
    filter: EventFilter,
    ownerId?: number,
    admin = false,
  ): Promise<Page<ActivityEvent>> {
    const search = normalizeSearch(filter.search)?.toLowerCase();
    const items = this.store.state.events
      .filter((event) =>
        admin
          ? filter.status === undefined || event.status === filter.status
          : ownerId === undefined
            ? event.status === EventStatus.Published
            : event.organizerUserId === ownerId,
      )
      .filter(
        (event) =>
          filter.locationType === undefined ||
          event.locationType === filter.locationType,
      )
      .filter(
        (event) =>
          !admin ||
          filter.moderatedFrom === undefined ||
          (event.moderatedAt !== null &&
            event.moderatedAt >= filter.moderatedFrom),
      )
      .filter(
        (event) =>
          !admin ||
          filter.moderatedTo === undefined ||
          (event.moderatedAt !== null &&
            event.moderatedAt < filter.moderatedTo),
      )
      .filter(
        (event) =>
          filter.organizationId === undefined ||
          event.organizationId === filter.organizationId,
      )
      .filter(
        (event) =>
          filter.organizerUserId === undefined ||
          event.organizerUserId === filter.organizerUserId,
      )
      .filter((event) => {
        if (admin || (ownerId !== undefined && filter.scope === undefined))
          return true;
        const now = filter.now ?? this.store.clock.now();
        const end =
          event.endsAt ?? new Date(event.startsAt.getTime() + 3600000);
        return filter.scope === EventScope.Past
          ? end <= now
          : event.startsAt > now || (event.allowLateJoin && end > now);
      })
      .filter(
        (event) =>
          filter.specialGroupId === undefined ||
          event.specialGroupId === filter.specialGroupId,
      )
      .filter((event) => filter.id === undefined || event.id === filter.id)
      .filter(
        (event) =>
          filter.sportId === undefined || event.sportId === filter.sportId,
      )
      .filter(
        (event) =>
          filter.format === undefined || event.format === filter.format,
      )
      .filter(
        (event) =>
          filter.registrationMode === undefined ||
          event.registrationMode === filter.registrationMode,
      )
      .filter(
        (event) => filter.from === undefined || event.startsAt >= filter.from,
      )
      .filter((event) => filter.to === undefined || event.startsAt < filter.to)
      .filter(
        (event) =>
          !search ||
          (admin
            ? [event.title, event.description]
            : [event.title, event.description, event.location]
          ).some((value) => value.toLowerCase().includes(search)),
      )
      .filter((event) => {
        const levels = Object.values(SkillLevel);
        if (
          filter.level !== undefined &&
          ((event.levelMin !== null &&
            levels.indexOf(filter.level) < levels.indexOf(event.levelMin)) ||
            (event.levelMax !== null &&
              levels.indexOf(filter.level) > levels.indexOf(event.levelMax)))
        )
          return false;
        if (
          filter.beginnerFriendly !== undefined &&
          event.beginnerFriendly !== filter.beginnerFriendly
        )
          return false;
        if (filter.hasSpots !== undefined) {
          const capacity =
            event.maxParticipants ??
            (event.teamCount !== null && event.teamSize !== null
              ? event.teamCount * event.teamSize
              : null);
          const taken = this.store.state.participations.filter(
            (p) => p.eventId === event.id && p.status === "confirmed",
          ).length;
          if ((capacity === null || taken < capacity) !== filter.hasSpots)
            return false;
        }
        if (
          filter.near &&
          filter.radiusKm !== undefined &&
          event.locationType !== LocationType.Online
        ) {
          const d = distanceKm(filter.near, event);
          if (d === null || d > filter.radiusKm) return false;
        }
        return true;
      })
      .map((event) => ({
        ...event,
        ...(filter.near
          ? {
              distanceKm:
                event.locationType === LocationType.Online
                  ? null
                  : distanceKm(filter.near, event),
            }
          : {}),
      }))
      .sort((a, b) =>
        admin
          ? filter.dateOrder
            ? (filter.dateOrder === "desc" ? -1 : 1) *
              (a.startsAt.getTime() - b.startsAt.getTime() || a.id - b.id)
            : b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id
          : (filter.sort === EventSort.Distance
              ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)
              : 0) ||
            a.startsAt.getTime() - b.startsAt.getTime() ||
            a.id - b.id,
      );
    const offset = pageOffset(filter);
    return {
      items: items
        .slice(offset, offset + filter.limit)
        .map((event) => this.hydrate(event)),
      total: items.length,
    };
  }

  /** Возвращает все статусы и архив с теми же границами периода модерации, что и PostgreSQL. */
  listForAdmin(filter: EventFilter): Promise<Page<ActivityEvent>> {
    return this.listFiltered(filter, undefined, true);
  }

  /** Публикует встречу первой версии, проверяя ссылки до изменения состояния. */
  async create(
    values: EventValues,
    organizerUserId: number,
    organizationId: number | null = null,
  ): Promise<ActivityEvent> {
    this.assertReferences(values.sportId, organizerUserId);
    if (
      organizationId !== null &&
      !this.store.state.organizations.some(
        (o) => o.id === organizationId && o.accountId === organizerUserId,
      )
    )
      throw ApiException.conflict("Организация не найдена");
    const now = this.store.clock.now();
    const event: StoredEvent = {
      ...structuredClone(values),
      teams: [],
      roleSlots: [],
      id: ++this.store.state.sequences.events,
      organizerUserId,
      organizationId,
      priceMinor: null,
      currency: null,
      cancelReason: null,
      cancelledAt: null,
      moderationReason: null,
      moderatedByUserId: null,
      moderatedAt: null,
      status: EventStatus.Published,
      version: 1,
      reminderScheduleVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.rebuildComposition(event);
    this.store.state.events.push(event);
    return this.hydrate(event);
  }

  /** Сериализует модерацию с изменениями автора и записью участников. */
  moderate(
    id: number,
    change: (current: ActivityEvent) => ActivityEvent,
  ): Promise<ActivityEvent> {
    return this.mutateEvent(id, null, undefined, change);
  }

  /** Проверяет версию и автора (кроме ownerId=null); повторяет no-op и смену поколения напоминаний TypeORM-версии. */
  async mutate(
    id: number,
    ownerId: number | null,
    expectedVersion: number,
    change: (current: ActivityEvent) => ActivityEvent | Promise<ActivityEvent>,
  ): Promise<ActivityEvent> {
    return this.mutateEvent(id, ownerId, expectedVersion, change);
  }

  private async mutateEvent(
    id: number,
    ownerId: number | null,
    expectedVersion: number | undefined,
    change: (current: ActivityEvent) => ActivityEvent | Promise<ActivityEvent>,
  ): Promise<ActivityEvent> {
    const run = async () => {
      const stored = this.store.state.events.find((item) => item.id === id);
      if (!stored) throw ApiException.notFound("Событие не найдено");
      if (ownerId !== null && stored.organizerUserId !== ownerId)
        throw ApiException.forbidden("Нет доступа к событию");
      if (expectedVersion !== undefined)
        assertResourceVersion(stored.version, expectedVersion);
      const current = this.hydrate(stored);
      const changed = await change(current);
      if (changed === current) return current;
      this.assertReferences(changed.sportId, stored.organizerUserId);
      const updated: StoredEvent = structuredClone({
        id: stored.id,
        organizerUserId: stored.organizerUserId,
        createdAt: stored.createdAt,
        reminderScheduleVersion:
          stored.reminderScheduleVersion +
          (stored.startsAt.getTime() !== changed.startsAt.getTime() ? 1 : 0),
        specialGroupId: changed.specialGroupId,
        sportId: changed.sportId,
        title: changed.title,
        description: changed.description,
        location: changed.location,
        conditions: changed.conditions,
        format: changed.format,
        registrationMode: changed.registrationMode,
        startsAt: changed.startsAt,
        endsAt: changed.endsAt,
        minParticipants: changed.minParticipants,
        maxParticipants: changed.maxParticipants,
        levelMin: changed.levelMin,
        levelMax: changed.levelMax,
        beginnerFriendly: changed.beginnerFriendly,
        equipment: changed.equipment,
        roles: changed.roles,
        applicationQuestion: changed.applicationQuestion,
        prizes: changed.prizes,
        teamCount: changed.teamCount,
        teamSize: changed.teamSize,
        waitlistEnabled: changed.waitlistEnabled,
        seriesSourceEventId: changed.seriesSourceEventId,
        templateSnapshot: changed.templateSnapshot,
        teams: changed.teams,
        roleSlots: changed.roleSlots,
        skillLevel: changed.skillLevel,
        hostName: changed.hostName,
        minAge: changed.minAge,
        maxAge: changed.maxAge,
        organizationId: stored.organizationId,
        locationType: changed.locationType,
        latitude: changed.latitude,
        longitude: changed.longitude,
        onlinePlatform: changed.onlinePlatform,
        privateInfo: changed.privateInfo,
        allowLateJoin: changed.allowLateJoin,
        cancelReason: changed.cancelReason,
        cancelledAt: changed.cancelledAt,
        moderationReason: changed.moderationReason,
        moderatedAt: changed.moderatedAt,
        moderatedByUserId: changed.moderatedByUserId,
        priceMinor: null,
        currency: null,
        status: changed.status,
        version: stored.version + 1,
        updatedAt: this.store.clock.now(),
      });
      if (compositionChanged(current, changed))
        this.rebuildComposition(updated);
      this.store.state.events[this.store.state.events.indexOf(stored)] =
        updated;
      return this.hydrate(updated);
    };
    return this.inTransaction ? run() : this.store.exclusive(run);
  }

  /** Создаёт команду и квоты в общем состоянии, которое откатывает transaction runner. */
  async createTeam(
    event: ActivityEvent,
    values: NewEventTeam,
  ): Promise<EventTeam> {
    const stored = this.store.state.events.find((item) => item.id === event.id);
    if (!stored) throw ApiException.notFound("Мероприятие не найдено");
    const team = Object.assign(new EventTeam(), values, {
      id: ++this.store.state.sequences.teams,
      eventId: event.id,
      createdAt: this.store.clock.now(),
    });
    stored.teams.push(team);
    stored.roleSlots.push(
      ...event.roles.map((role) =>
        Object.assign(new EventRoleSlot(), {
          id: ++this.store.state.sequences.roleSlots,
          eventId: event.id,
          teamId: team.id,
          code: role.code,
          name: role.name,
          capacity: role.defaultCount,
        }),
      ),
    );
    return structuredClone(team);
  }

  /** Повторяет изменение названия и объявления команды без обращения к БД. */
  async updateTeam(
    eventId: number,
    teamId: number,
    changes: Partial<EventTeamChanges>,
  ): Promise<EventTeam> {
    const team = this.store.state.events
      .find((event) => event.id === eventId)
      ?.teams.find((item) => item.id === teamId);
    if (!team) throw ApiException.notFound("Команда не найдена");
    Object.assign(team, changes);
    return structuredClone(team);
  }

  private rebuildComposition(event: StoredEvent): void {
    event.teams = defaultTeamNames(event).map((name) =>
      Object.assign(new EventTeam(), {
        id: ++this.store.state.sequences.teams,
        eventId: event.id,
        name,
        capacity: event.teamSize,
        captainUserId: null,
        captain: null,
        lookingFor: [],
        createdAt: this.store.clock.now(),
      }),
    );
    event.roleSlots = (
      event.teams.length || event.format === ActivityFormat.Team
        ? event.teams.map((t) => t.id)
        : [null]
    ).flatMap((teamId) =>
      event.roles.map((role) =>
        Object.assign(new EventRoleSlot(), {
          id: ++this.store.state.sequences.roleSlots,
          eventId: event.id,
          teamId,
          code: role.code,
          name: role.name,
          capacity: role.defaultCount,
        }),
      ),
    );
    for (const p of this.store.state.participations.filter(
      (p) => p.eventId === event.id,
    )) {
      p.teamId = null;
      p.roleSlotId = null;
    }
  }

  private assertReferences(sportId: number, userId: number): void {
    if (
      !this.store.state.sports.some((sport) => sport.id === sportId) ||
      !this.store.state.users.some((user) => user.id === userId)
    )
      throw ApiException.conflict(
        "Вид спорта больше недоступен, обновите выбор",
      );
  }

  private hydrate(event: StoredEvent): ActivityEvent {
    const sport = this.store.state.sports.find(
      (item) => item.id === event.sportId,
    );
    const organizer = this.store.state.users.find(
      (item) => item.id === event.organizerUserId,
    );
    if (!sport || !organizer)
      throw new Error(`Связи события ${event.id} не найдены`);
    const raw =
      event.organizationId === null
        ? null
        : this.store.state.organizations.find(
            (o) => o.id === event.organizationId,
          );
    const organization = raw
      ? {
          ...raw,
          account: organizer,
          reviewedBy: null,
          sports: this.store.state.sports.filter((s) =>
            raw.sportIds.includes(s.id),
          ),
        }
      : null;
    return structuredClone({
      ...event,
      specialGroup:
        this.store.state.specialGroups.find(
          (group) => group.id === event.specialGroupId,
        ) ?? null,
      sport,
      organizer,
      organization,
      teams: (event.teams ?? []).map((team) => ({
        ...team,
        captain:
          this.store.state.users.find(
            (user) => user.id === team.captainUserId,
          ) ?? null,
      })),
    });
  }
}
