import { EntityManager } from "typeorm";
import { EventBan } from "./event-ban.entity";
import { EventBansRepository } from "./event-bans.repository";

/** Хранит блокировки через тот же EntityManager, что и изменения участия. */
export class TypeOrmEventBansRepository implements EventBansRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository() {
    return this.manager.getRepository(EventBan);
  }

  find(eventId: number, userId: number): Promise<EventBan | null> {
    return this.repository.findOneBy({ eventId, userId });
  }

  list(eventId: number): Promise<EventBan[]> {
    return this.repository.find({
      where: { eventId },
      order: { createdAt: "ASC", userId: "ASC" },
    });
  }

  create(
    eventId: number,
    userId: number,
    reason: string | null,
  ): Promise<EventBan> {
    return this.repository.save(
      this.repository.create({ eventId, userId, reason }),
    );
  }

  async delete(eventId: number, userId: number): Promise<void> {
    await this.repository.delete({ eventId, userId });
  }
}
