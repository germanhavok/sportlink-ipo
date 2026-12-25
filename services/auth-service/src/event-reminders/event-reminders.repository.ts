import { NotificationType } from "../notifications/notification.entity";

export const EVENT_REMINDERS_REPOSITORY = Symbol("EVENT_REMINDERS_REPOSITORY");
export const REMINDER_KINDS = [24, 1] as const;
export type ReminderHours = (typeof REMINDER_KINDS)[number];

export interface ReminderEvent {
  id: number;
  title: string;
  startsAt: Date;
  startsAtSnapshot: string;
  location: string;
  reminderScheduleVersion: number;
}

export interface ReminderContent {
  type: NotificationType;
  title: string;
  body: string;
  location: string;
}

export interface EventRemindersRepository {
  /** Находит ограниченную порцию событий с подходящими ещё не доставленными напоминаниями. */
  findDueEventIds(limit: number): Promise<number[]>;
  /** Блокирует только строку события; занятое другим worker событие пропускает. */
  lockEvent(id: number): Promise<ReminderEvent | null>;
  /** Атомарно записывает уведомления после повторной проверки условий в свежем snapshot. */
  insertDue(
    event: ReminderEvent,
    hours: ReminderHours,
    content: ReminderContent,
    limit: number,
  ): Promise<number>;
}
