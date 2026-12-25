import { EventFeedback } from "./event-feedback.entity";
import { FeedbackType } from "./feedback.enums";
import { FeedbackRepository, NewFeedback } from "./feedback.repository";
import { RecFeedback } from "./scoring/scoring.types";

export interface FeedbackStore {
  eventFeedback: EventFeedback[];
  eventFeedbackSequence: number;
  events: {
    id: number;
    sportId: number;
    startsAt: Date;
    organizerUserId: number;
  }[];
}

/** Повторяет upsert, замену типов и выборку для подсчёта без SQL; состояние берёт заново после отката. */
export class InMemoryFeedbackRepository implements FeedbackRepository {
  constructor(private readonly state: () => FeedbackStore) {}

  /** Повторяет выборку последних оценок текущего участника для страницы записей. */
  async listRatings(
    userId: number,
    eventIds: number[],
  ): Promise<Map<number, FeedbackType.Liked | FeedbackType.Disliked>> {
    const ratings = new Map<
      number,
      FeedbackType.Liked | FeedbackType.Disliked
    >();
    const ids = new Set(eventIds);
    const rows = this.state()
      .eventFeedback.filter(
        (item) => item.userId === userId && ids.has(item.eventId),
      )
      .sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
      );
    for (const row of rows) {
      if (
        !ratings.has(row.eventId) &&
        (row.type === FeedbackType.Liked || row.type === FeedbackType.Disliked)
      )
        ratings.set(row.eventId, row.type);
    }
    return ratings;
  }

  async save(
    data: NewFeedback,
    replaces: readonly FeedbackType[] = [],
  ): Promise<EventFeedback> {
    const state = this.state();
    if (!state.events.some((event) => event.id === data.eventId))
      throw new Error(`FK: мероприятие ${data.eventId} не найдено`);
    state.eventFeedback = state.eventFeedback.filter(
      (item) =>
        item.userId !== data.userId ||
        item.eventId !== data.eventId ||
        !replaces.includes(item.type),
    );
    const existing = state.eventFeedback.find(
      (item) =>
        item.userId === data.userId &&
        item.eventId === data.eventId &&
        item.type === data.type,
    );
    if (existing) {
      existing.reason = data.reason;
      existing.createdAt = data.createdAt;
      return structuredClone(existing);
    }
    const created = Object.assign(new EventFeedback(), {
      ...data,
      id: ++state.eventFeedbackSequence,
    });
    state.eventFeedback.push(created);
    return structuredClone(created);
  }

  async listForScoring(userId: number, since: Date): Promise<RecFeedback[]> {
    const state = this.state();
    return state.eventFeedback
      .filter((item) => item.userId === userId && item.createdAt >= since)
      .sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
      )
      .flatMap((item) => {
        const event = state.events.find((e) => e.id === item.eventId);
        return event
          ? [
              {
                eventId: item.eventId,
                type: item.type,
                reason: item.reason,
                createdAt: new Date(item.createdAt),
                sportId: event.sportId,
                startsAt: new Date(event.startsAt),
                organizerUserId: event.organizerUserId,
              },
            ]
          : [];
      });
  }
}
