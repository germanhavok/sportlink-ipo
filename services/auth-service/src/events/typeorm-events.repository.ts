import { EventTeam, EventRoleSlot } from "./event-composition.entity";
import { compositionChanged, defaultTeamNames } from "./event-composition";
import {
  EntityManager,
  FindOptionsRelations,
  In,
  QueryFailedError,
  Repository,
  SelectQueryBuilder,
} from "typeorm";
import { ApiException } from "../common/api-exception";
import { Page, pageOffset } from "../common/pagination";
import { assertResourceVersion } from "../common/resource-version";
import { escapeLike, normalizeSearch } from "../common/search";
import { ActivityEvent } from "./activity-event.entity";
import { EventDuplication } from "./event-duplication.entity";
import { ActivityFormat, EventStatus } from "./activity-format";
import {
  EventsRepository,
  NewEventTeam,
  EventTeamChanges,
} from "./events.repository";
import {
  EventFilter,
  EventValues,
  EventScope,
  EventSort,
  EventDateOrder,
  LocationType,
} from "./events.types";

const RELATIONS: FindOptionsRelations<ActivityEvent> = {
  specialGroup: true,
  teams: { captain: true },
  roleSlots: true,
  sport: true,
  organizer: true,
  organization: true,
};

const PG_FOREIGN_KEY_VIOLATION = "23503";

/**
 * Реализация `EventsRepository` на TypeORM. Список строится в два запроса:
 * страница идентификаторов с фильтрами и сортировкой, затем загрузка
 * событий со связями. Изменение идёт в транзакции с блокировкой только
 * строки события — JOIN с необязательными связями при `FOR UPDATE` в
 * PostgreSQL недопустим.
 */
export class TypeOrmEventsRepository implements EventsRepository {
  constructor(private readonly manager: EntityManager) {}

  /** Блокирует ключ до конца транзакции, включая конкурентные запросы с другого экземпляра API. */
  async findDuplication(
    organizerUserId: number,
    requestId: string,
  ): Promise<EventDuplication | null> {
    if (!this.manager.queryRunner?.isTransactionActive)
      throw new Error("Event duplication requires a transaction");
    await this.manager.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`event-duplication:${organizerUserId}:${requestId}`],
    );
    return this.manager
      .getRepository(EventDuplication)
      .findOneBy({ organizerUserId, requestId });
  }

  /** Записывает результат в той же транзакции, что и копии мероприятий. */
  async saveDuplication(duplication: EventDuplication): Promise<void> {
    await this.manager.getRepository(EventDuplication).insert(duplication);
  }

  private get repository(): Repository<ActivityEvent> {
    return this.manager.getRepository(ActivityEvent);
  }

  async findById(id: number, lock = false): Promise<ActivityEvent | null> {
    if (lock) {
      await this.repository
        .createQueryBuilder("e")
        .select("e.id")
        .where("e.id = :id", { id })
        .setLock("pessimistic_write")
        .getRawOne();
    }
    return this.repository.findOne({ where: { id }, relations: RELATIONS });
  }

  /** Возвращает событие со связями; при отсутствии связи не подставляются. */
  async findPublic(id: number): Promise<ActivityEvent | null> {
    return this.repository.findOne({
      where: { id, status: EventStatus.Published },
      relations: RELATIONS,
    });
  }

  /** Идентификаторы страницы с фильтрами, затем загрузка событий со связями. */
  async list(
    filter: EventFilter,
    ownerId?: number,
  ): Promise<Page<ActivityEvent>> {
    return this.manager.transaction("REPEATABLE READ", (manager) =>
      new TypeOrmEventsRepository(manager).listSnapshot(filter, ownerId),
    );
  }

  /** Возвращает все статусы и архив; период последней модерации ограничивает и строки, и total. */
  listForAdmin(filter: EventFilter): Promise<Page<ActivityEvent>> {
    return this.manager.transaction("REPEATABLE READ", (manager) =>
      new TypeOrmEventsRepository(manager).listSnapshot(
        filter,
        undefined,
        true,
      ),
    );
  }

  private async listSnapshot(
    filter: EventFilter,
    ownerId?: number,
    admin = false,
  ): Promise<Page<ActivityEvent>> {
    const query = this.idsQuery();
    if (admin) {
      if (filter.status !== undefined)
        query.andWhere("e.status = :status", { status: filter.status });
      if (filter.moderatedFrom !== undefined)
        query.andWhere("e.moderatedAt >= :moderatedFrom", {
          moderatedFrom: filter.moderatedFrom,
        });
      if (filter.moderatedTo !== undefined)
        query.andWhere("e.moderatedAt < :moderatedTo", {
          moderatedTo: filter.moderatedTo,
        });
    } else if (ownerId === undefined) {
      query.andWhere("e.status = :status", { status: EventStatus.Published });
    } else {
      query.andWhere("e.organizerUserId = :ownerId", { ownerId });
    }
    for (const key of [
      "locationType",
      "organizationId",
      "organizerUserId",
    ] as const) {
      if (filter[key] !== undefined)
        query.andWhere(`e.${key} = :${key}`, { [key]: filter[key] });
    }
    if (!admin && (ownerId === undefined || filter.scope !== undefined)) {
      const now = filter.now ?? new Date();
      const end = "COALESCE(e.endsAt, e.startsAt + INTERVAL '60 minutes')";
      if (filter.scope === EventScope.Past)
        query.andWhere(`${end} <= :now`, { now });
      else
        query.andWhere(
          `(e.startsAt > :now OR (e.allowLateJoin = TRUE AND ${end} > :now))`,
          { now },
        );
    }
    if (filter.id !== undefined) {
      query.andWhere("e.id = :id", { id: filter.id });
    }
    if (filter.specialGroupId !== undefined)
      query.andWhere("e.specialGroupId = :specialGroupId", {
        specialGroupId: filter.specialGroupId,
      });
    if (filter.sportId !== undefined) {
      query.andWhere("e.sportId = :sportId", { sportId: filter.sportId });
    }
    if (filter.format !== undefined) {
      query.andWhere("e.format = :format", { format: filter.format });
    }
    if (filter.registrationMode !== undefined) {
      query.andWhere("e.registrationMode = :mode", {
        mode: filter.registrationMode,
      });
    }
    if (filter.from !== undefined) {
      query.andWhere("e.startsAt >= :from", { from: filter.from });
    }
    if (filter.to !== undefined) {
      query.andWhere("e.startsAt < :to", { to: filter.to });
    }
    if (filter.level !== undefined) {
      const rank =
        "array_position(ARRAY['beginner','intermediate','advanced']::text[], :level)";
      query.andWhere(
        `(e.levelMin IS NULL OR array_position(ARRAY['beginner','intermediate','advanced']::text[], e.levelMin) <= ${rank})`,
        { level: filter.level },
      );
      query.andWhere(
        `(e.levelMax IS NULL OR array_position(ARRAY['beginner','intermediate','advanced']::text[], e.levelMax) >= ${rank})`,
        { level: filter.level },
      );
    }
    if (filter.beginnerFriendly !== undefined)
      query.andWhere("e.beginnerFriendly = :beginnerFriendly", {
        beginnerFriendly: filter.beginnerFriendly,
      });
    if (filter.hasSpots !== undefined) {
      const capacity = "COALESCE(e.maxParticipants, e.teamCount * e.teamSize)";
      const taken =
        "(SELECT count(*) FROM event_participations p WHERE p.event_id = e.id AND p.status = 'confirmed')";
      query.andWhere(
        filter.hasSpots
          ? `(${capacity} IS NULL OR ${taken} < ${capacity})`
          : `(${capacity} IS NOT NULL AND ${taken} >= ${capacity})`,
      );
    }
    if (filter.near) {
      const distance = `CASE WHEN e.locationType = 'offline' AND e.latitude IS NOT NULL AND e.longitude IS NOT NULL THEN 12742 * asin(sqrt(LEAST(1.0, GREATEST(0.0,
        power(sin(radians(e.latitude::double precision - :nearLat) / 2), 2) +
        cos(radians(:nearLat)) * cos(radians(e.latitude::double precision)) *
        power(sin(radians(e.longitude::double precision - :nearLng) / 2), 2))))) ELSE NULL END`;
      query.addSelect(distance, "distanceKm").setParameters({
        nearLat: filter.near.latitude,
        nearLng: filter.near.longitude,
      });
      if (filter.radiusKm !== undefined)
        query.andWhere(
          `(e.locationType = :online OR (${distance}) <= :radiusKm)`,
          { online: LocationType.Online, radiusKm: filter.radiusKm },
        );
    }
    const search = normalizeSearch(filter.search);
    if (search) {
      query.andWhere(
        admin
          ? "(e.title ILIKE :search OR e.description ILIKE :search)"
          : "(e.title ILIKE :search OR e.description ILIKE :search OR e.location ILIKE :search)",
        { search: `%${escapeLike(search)}%` },
      );
    }
    if (admin && filter.dateOrder) {
      const direction =
        filter.dateOrder === EventDateOrder.Desc ? "DESC" : "ASC";
      query.orderBy("e.startsAt", direction).addOrderBy("e.id", direction);
    } else if (admin)
      query.orderBy("e.createdAt", "DESC").addOrderBy("e.id", "DESC");
    else if (filter.sort === EventSort.Distance)
      query
        .orderBy('"distanceKm"', "ASC", "NULLS LAST")
        .addOrderBy("e.startsAt", "ASC")
        .addOrderBy("e.id", "ASC");
    else query.orderBy("e.startsAt", "ASC").addOrderBy("e.id", "ASC");
    return this.page(query, filter.page, filter.limit);
  }

  /** Сохраняет опубликованную встречу первой версии и загружает её связи. */
  async create(
    values: EventValues,
    organizerUserId: number,
    organizationId: number | null = null,
  ): Promise<ActivityEvent> {
    try {
      const saved = await this.repository.save(
        this.repository.create({
          ...values,
          organizerUserId,
          organizationId,
          priceMinor: null,
          currency: null,
          status: EventStatus.Published,
          version: 1,
        }),
      );
      await this.rebuildComposition(saved);
      return await this.findExisting(saved.id);
    } catch (error) {
      if (isForeignKeyViolation(error))
        throw ApiException.conflict(
          "Вид спорта больше недоступен, обновите выбор",
        );
      throw error;
    }
  }

  /** Сериализует модерацию с изменениями автора и записью участников. */
  moderate(
    id: number,
    change: (current: ActivityEvent) => ActivityEvent,
  ): Promise<ActivityEvent> {
    return this.mutateEvent(id, null, undefined, change);
  }

  /**
   * Проверяет версию и, кроме административной правки с ownerId=null, автора под блокировкой.
   * Меняет поколение напоминаний только при смене начала; неизменный timestamp сохраняет точно.
   */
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
    return this.manager.transaction(async (transactionManager) => {
      const repository = transactionManager.getRepository(ActivityEvent);
      await repository
        .createQueryBuilder("e")
        .select("e.id")
        .where("e.id = :id", { id })
        .setLock("pessimistic_write")
        .getRawOne();
      const current = await repository.findOne({
        where: { id },
        relations: RELATIONS,
      });
      if (!current) {
        throw ApiException.notFound("Событие не найдено");
      }
      if (ownerId !== null && current.organizerUserId !== ownerId) {
        throw ApiException.forbidden("Нет доступа к событию");
      }
      if (expectedVersion !== undefined)
        assertResourceVersion(current.version, expectedVersion);
      const changed = await change(current);
      if (changed === current) {
        return current;
      }
      const patch = {
        specialGroupId: changed.specialGroupId,
        sportId: changed.sportId,
        title: changed.title,
        description: changed.description,
        location: changed.location,
        conditions: changed.conditions,
        format: changed.format,
        registrationMode: changed.registrationMode,
        ...(current.startsAt.getTime() !== changed.startsAt.getTime()
          ? { startsAt: changed.startsAt }
          : {}),
        reminderScheduleVersion:
          current.reminderScheduleVersion +
          (current.startsAt.getTime() !== changed.startsAt.getTime() ? 1 : 0),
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
        skillLevel: changed.skillLevel,
        hostName: changed.hostName,
        minAge: changed.minAge,
        maxAge: changed.maxAge,
        locationType: changed.locationType,
        latitude: changed.latitude,
        longitude: changed.longitude,
        onlinePlatform: changed.onlinePlatform,
        privateInfo: changed.privateInfo,
        allowLateJoin: changed.allowLateJoin,
        cancelReason: changed.cancelReason,
        cancelledAt: changed.cancelledAt,
        moderationReason: changed.moderationReason,
        moderatedByUserId: changed.moderatedByUserId,
        moderatedAt: changed.moderatedAt,
        priceMinor: null,
        currency: null,
        status: changed.status,
        version: current.version + 1,
        updatedAt: new Date(),
      };
      try {
        await repository.update(current.id, patch);
      } catch (error) {
        if (isForeignKeyViolation(error)) {
          throw ApiException.conflict(
            "Вид спорта больше недоступен, обновите выбор",
          );
        }
        throw error;
      }
      if (compositionChanged(current, changed))
        await new TypeOrmEventsRepository(
          transactionManager,
        ).rebuildComposition(changed);
      const updated = await repository.findOne({
        where: { id: current.id },
        relations: RELATIONS,
      });
      if (!updated) {
        throw new Error(`Событие ${id} не найдено после записи`);
      }
      return updated;
    });
  }

  /** Сохраняет команду и отдельные квоты ролей в транзакции вызывающего сервиса. */
  async createTeam(
    event: ActivityEvent,
    values: NewEventTeam,
  ): Promise<EventTeam> {
    const repository = this.manager.getRepository(EventTeam);
    const team = await repository.save(
      repository.create({ ...values, eventId: event.id }),
    );
    const slots = this.manager.getRepository(EventRoleSlot);
    await slots.save(
      event.roles.map((role) =>
        slots.create({
          eventId: event.id,
          teamId: team.id,
          code: role.code,
          name: role.name,
          capacity: role.defaultCount,
        }),
      ),
    );
    return team;
  }

  /** Обновляет публичные поля команды без изменения её вместимости и капитана. */
  async updateTeam(
    eventId: number,
    teamId: number,
    changes: Partial<EventTeamChanges>,
  ): Promise<EventTeam> {
    const repository = this.manager.getRepository(EventTeam);
    if (Object.keys(changes).length)
      await repository.update({ id: teamId, eventId }, changes);
    return repository.findOneByOrFail({ id: teamId, eventId });
  }

  private async rebuildComposition(event: ActivityEvent): Promise<void> {
    await this.manager
      .getRepository(EventRoleSlot)
      .delete({ eventId: event.id });
    await this.manager.getRepository(EventTeam).delete({ eventId: event.id });
    const teams = await this.manager.getRepository(EventTeam).save(
      defaultTeamNames(event).map((name) =>
        this.manager.getRepository(EventTeam).create({
          eventId: event.id,
          name,
          capacity: event.teamSize,
          captainUserId: null,
          lookingFor: [],
        }),
      ),
    );
    const teamIds =
      teams.length || event.format === ActivityFormat.Team
        ? teams.map((team) => team.id)
        : [null];
    await this.manager.getRepository(EventRoleSlot).save(
      teamIds.flatMap((teamId) =>
        event.roles.map((role) =>
          this.manager.getRepository(EventRoleSlot).create({
            eventId: event.id,
            teamId,
            code: role.code,
            name: role.name,
            capacity: role.defaultCount,
          }),
        ),
      ),
    );
  }

  private idsQuery(): SelectQueryBuilder<ActivityEvent> {
    return this.repository.createQueryBuilder("e").select("e.id", "id");
  }

  private async page(
    query: SelectQueryBuilder<ActivityEvent>,
    page: number,
    limit: number,
  ): Promise<Page<ActivityEvent>> {
    const total = await query.clone().getCount();
    const rows = await query
      .offset(pageOffset({ page, limit }))
      .limit(limit)
      .getRawMany<{ id: number; distanceKm?: number | null }>();
    const ids = rows.map((row) => Number(row.id));
    if (ids.length === 0) {
      return { items: [], total };
    }
    const events = await this.repository.find({
      where: { id: In(ids) },
      relations: RELATIONS,
    });
    const byId = new Map(events.map((event) => [event.id, event]));
    const items = ids.flatMap((id) => {
      const event = byId.get(id);
      const row = rows.find((row) => Number(row.id) === id);
      if (event && row?.distanceKm !== undefined)
        event.distanceKm =
          row.distanceKm === null ? null : Number(row.distanceKm);
      return event ? [event] : [];
    });
    return { items, total };
  }

  private async findExisting(id: number): Promise<ActivityEvent> {
    const event = await this.repository.findOne({
      where: { id },
      relations: RELATIONS,
    });
    if (!event) {
      throw new Error(`Событие ${id} не найдено после записи`);
    }
    return event;
  }
}

function isForeignKeyViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError: unknown = error.driverError;
  return (
    typeof driverError === "object" &&
    driverError !== null &&
    (driverError as { code?: unknown }).code === PG_FOREIGN_KEY_VIOLATION
  );
}
