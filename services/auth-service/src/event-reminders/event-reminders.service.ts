import { Inject, Injectable } from "@nestjs/common";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";
import {
  EVENT_REMINDERS_REPOSITORY,
  EventRemindersRepository,
  REMINDER_KINDS,
} from "./event-reminders.repository";

/** Доставляет ограниченную порцию напоминаний; повторный запуск безопасен благодаря durable dedup. */
@Injectable()
export class EventRemindersService {
  constructor(
    @Inject(EVENT_REMINDERS_REPOSITORY)
    private readonly reminders: EventRemindersRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
  ) {}

  /** Обрабатывает не более 20 событий и 500 получателей каждого вида на событие за один poll. */
  async processDue(): Promise<number> {
    const ids = await this.reminders.findDueEventIds(20);
    let inserted = 0;
    for (const id of ids) {
      inserted += await this.transactions.run(async (tx) => {
        const event = await tx.eventReminders.lockEvent(id);
        if (!event) return 0;
        let count = 0;
        for (const hours of REMINDER_KINDS) {
          const type =
            hours === 24
              ? NotificationType.EventReminder24h
              : NotificationType.EventReminder1h;
          const text = notificationText(type, {
            eventTitle: event.title,
            startsAt: event.startsAt.toISOString(),
            location: event.location,
          });
          count += await tx.eventReminders.insertDue(
            event,
            hours,
            { ...text, type, location: event.location },
            500,
          );
        }
        return count;
      });
    }
    return inserted;
  }
}
