import { EntityManager, In } from "typeorm";
import { EventFeedback } from "./event-feedback.entity";
import { FeedbackReason, FeedbackType } from "./feedback.enums";
import { FeedbackRepository, NewFeedback } from "./feedback.repository";
import { RecFeedback } from "./scoring/scoring.types";

interface FeedbackRow {
  eventId: number;
  type: FeedbackType;
  reason: FeedbackReason | null;
  createdAt: Date | string;
  sportId: number;
  startsAt: Date | string;
  organizerUserId: number;
}

/** Хранит отзывы в PostgreSQL; upsert опирается на уникальный ключ (user, event, type). */
export class TypeOrmFeedbackRepository implements FeedbackRepository {
  constructor(private readonly manager: EntityManager) {}

  /** Читает оценки страницы одним запросом; при нескольких ответах берёт последний. */
  async listRatings(
    userId: number,
    eventIds: number[],
  ): Promise<Map<number, FeedbackType.Liked | FeedbackType.Disliked>> {
    const ratings = new Map<
      number,
      FeedbackType.Liked | FeedbackType.Disliked
    >();
    if (eventIds.length === 0) return ratings;
    const rows = await this.manager.getRepository(EventFeedback).find({
      select: { eventId: true, type: true },
      where: {
        userId,
        eventId: In(eventIds),
        type: In([FeedbackType.Liked, FeedbackType.Disliked]),
      },
      order: { createdAt: "DESC", id: "DESC" },
    });
    for (const row of rows) {
      if (
        !ratings.has(row.eventId) &&
        (row.type === FeedbackType.Liked || row.type === FeedbackType.Disliked)
      )
        ratings.set(row.eventId, row.type);
    }
    return ratings;
  }

  save(
    data: NewFeedback,
    replaces: readonly FeedbackType[] = [],
  ): Promise<EventFeedback> {
    return this.manager.transaction(async (manager) => {
      const repository = manager.getRepository(EventFeedback);
      await repository
        .createQueryBuilder()
        .insert()
        .values(data)
        .orUpdate(["reason", "created_at"], ["user_id", "event_id", "type"])
        .execute();
      if (replaces.length > 0)
        await repository.delete({
          userId: data.userId,
          eventId: data.eventId,
          type: In([...replaces]),
        });
      const saved = await repository.findOneBy({
        userId: data.userId,
        eventId: data.eventId,
        type: data.type,
      });
      if (!saved)
        throw new Error(
          `Отзыв ${data.type} пользователя ${data.userId} о мероприятии ${data.eventId} не найден после записи`,
        );
      return saved;
    });
  }

  async listForScoring(userId: number, since: Date): Promise<RecFeedback[]> {
    const rows = await this.manager
      .getRepository(EventFeedback)
      .createQueryBuilder("f")
      .innerJoin("f.event", "e")
      .select("f.eventId", "eventId")
      .addSelect("f.type", "type")
      .addSelect("f.reason", "reason")
      .addSelect("f.createdAt", "createdAt")
      .addSelect("e.sportId", "sportId")
      .addSelect("e.startsAt", "startsAt")
      .addSelect("e.organizerUserId", "organizerUserId")
      .where("f.userId = :userId", { userId })
      .andWhere("f.createdAt >= :since", { since })
      .orderBy("f.createdAt", "DESC")
      .addOrderBy("f.id", "DESC")
      .getRawMany<FeedbackRow>();
    return rows.map((row) => ({
      eventId: Number(row.eventId),
      type: row.type,
      reason: row.reason,
      createdAt: new Date(row.createdAt),
      sportId: Number(row.sportId),
      startsAt: new Date(row.startsAt),
      organizerUserId: Number(row.organizerUserId),
    }));
  }
}
