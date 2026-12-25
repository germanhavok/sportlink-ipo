import { EntityManager, QueryFailedError } from "typeorm";
import { ApiException } from "../common/api-exception";
import { Page, pageOffset } from "../common/pagination";
import { EventParticipation } from "./event-participation.entity";
import { ParticipationStatus } from "./participation-status.enum";
import {
  ParticipantProfile,
  NewParticipation,
  ParticipationFilter,
  ParticipationValues,
  ParticipationsRepository,
  PublicParticipant,
} from "./participations.repository";

/** Работает с участиями через переданный, в том числе транзакционный, EntityManager. */
export class TypeOrmParticipationsRepository implements ParticipationsRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository() {
    return this.manager.getRepository(EventParticipation);
  }

  findById(id: number): Promise<EventParticipation | null> {
    return this.repository.findOneBy({ id });
  }

  findByEventAndUser(
    eventId: number,
    userId: number,
  ): Promise<EventParticipation | null> {
    return this.repository.findOneBy({ eventId, userId });
  }

  /** Возвращает участия от новых к старым с общим числом записей по фильтру. */
  async list(filter: ParticipationFilter): Promise<Page<EventParticipation>> {
    const query = this.repository.createQueryBuilder("p");
    if (filter.eventId !== undefined)
      query.andWhere("p.eventId = :eventId", { eventId: filter.eventId });
    if (filter.userId !== undefined)
      query.andWhere("p.userId = :userId", { userId: filter.userId });
    if (filter.status !== undefined)
      query.andWhere("p.status = :status", { status: filter.status });
    if (filter.scope) {
      query
        .innerJoin("p.event", "e")
        .andWhere(
          filter.scope === "past"
            ? "COALESCE(e.endsAt, e.startsAt + INTERVAL '60 minutes') <= :now"
            : "COALESCE(e.endsAt, e.startsAt + INTERVAL '60 minutes') > :now",
          { now: filter.now },
        );
    }
    const [items, total] = await query
      .orderBy("p.id", "DESC")
      .skip(pageOffset(filter))
      .take(filter.limit)
      .getManyAndCount();
    return { items, total };
  }

  listConfirmed(eventId: number): Promise<PublicParticipant[]> {
    return this.repository
      .createQueryBuilder("p")
      .innerJoin("p.user", "u")
      .select("u.id", "id")
      .addSelect("u.name", "name")
      .addSelect("p.teamId", "teamId")
      .addSelect("p.roleSlotId", "roleSlotId")
      .where("p.eventId = :eventId", { eventId })
      .andWhere("p.status = :status", { status: ParticipationStatus.Confirmed })
      .orderBy("p.id", "ASC")
      .getRawMany<PublicParticipant>();
  }

  /** Загружает имена страницы состава и профиль только по официальному виду спорта без N+1. */
  async participantProfiles(
    userIds: number[],
    sportId: number,
  ): Promise<ParticipantProfile[]> {
    if (userIds.length === 0) return [];
    return this.manager.query(
      `SELECT u.id, u.name, i.level, COALESCE(i.role_codes, '[]'::jsonb) AS "roleCodes"
       FROM users u
       LEFT JOIN sports s ON s.id = $2 AND s.is_admin_defined
       LEFT JOIN user_sport_interests i ON i.user_id = u.id AND i.sport_id = s.id
       WHERE u.id = ANY($1::int[])`,
      [userIds, sportId],
    );
  }

  /** Возвращает очередь по времени записи с устойчивым порядком при совпадении времени. */
  listWaitlisted(eventId: number): Promise<EventParticipation[]> {
    return this.repository.find({
      where: { eventId, status: ParticipationStatus.Waitlisted },
      order: { createdAt: "ASC", id: "ASC" },
    });
  }

  countConfirmed(eventId: number): Promise<number> {
    return this.repository.countBy({
      eventId,
      status: ParticipationStatus.Confirmed,
    });
  }

  /** Создаёт участие; повтор пары мероприятие/пользователь возвращает 409. */
  async create(data: NewParticipation): Promise<EventParticipation> {
    try {
      return await this.repository.save(this.repository.create(data));
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === "23505" &&
        error.driverError?.constraint === "event_participations_event_user_key"
      )
        throw ApiException.conflict("Запись на мероприятие уже существует");
      throw error;
    }
  }

  /** Сохраняет изменяемые поля, не меняя пользователя и мероприятие. */
  async update(
    id: number,
    changes: Partial<ParticipationValues> & { createdAt?: Date },
  ): Promise<EventParticipation> {
    await this.repository.update(id, changes);
    const updated = await this.findById(id);
    if (!updated) throw ApiException.notFound("Запись не найдена");
    return updated;
  }
}
