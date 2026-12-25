import { EventBan } from "./event-ban.entity";

/** Работает с блокировками в транзакции под блокировкой строки мероприятия. */
export interface EventBansRepository {
  find(eventId: number, userId: number): Promise<EventBan | null>;
  list(eventId: number): Promise<EventBan[]>;
  create(
    eventId: number,
    userId: number,
    reason: string | null,
  ): Promise<EventBan>;
  delete(eventId: number, userId: number): Promise<void>;
}
