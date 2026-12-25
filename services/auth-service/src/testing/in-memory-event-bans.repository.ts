import { Clock } from "../common/clock";
import { EventBan } from "../participations/event-ban.entity";
import { EventBansRepository } from "../participations/event-bans.repository";

export interface EventBanStore {
  eventBans: EventBan[];
}

/** Повторяет хранение блокировок с поддержкой снимков и отката общей транзакции. */
export class InMemoryEventBansRepository implements EventBansRepository {
  constructor(
    private readonly state: () => EventBanStore,
    private readonly clock: Clock,
  ) {}

  async find(eventId: number, userId: number): Promise<EventBan | null> {
    return structuredClone(
      this.state().eventBans.find(
        (b) => b.eventId === eventId && b.userId === userId,
      ) ?? null,
    );
  }

  async list(eventId: number): Promise<EventBan[]> {
    return structuredClone(
      this.state()
        .eventBans.filter((b) => b.eventId === eventId)
        .sort(
          (a, b) =>
            a.createdAt.getTime() - b.createdAt.getTime() ||
            a.userId - b.userId,
        ),
    );
  }

  async create(
    eventId: number,
    userId: number,
    reason: string | null,
  ): Promise<EventBan> {
    const existing = await this.find(eventId, userId);
    if (existing) throw new Error("Блокировка уже существует");
    const ban = Object.assign(new EventBan(), {
      eventId,
      userId,
      reason,
      createdAt: this.clock.now(),
    });
    this.state().eventBans.push(ban);
    return structuredClone(ban);
  }

  async delete(eventId: number, userId: number): Promise<void> {
    this.state().eventBans = this.state().eventBans.filter(
      (b) => b.eventId !== eventId || b.userId !== userId,
    );
  }
}
