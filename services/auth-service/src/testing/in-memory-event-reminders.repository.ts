import { Notification } from "../notifications/notification.entity";
import { EventStatus } from "../events/activity-format";
import {
  EventRemindersRepository,
  ReminderContent,
  ReminderEvent,
  ReminderHours,
} from "../event-reminders/event-reminders.repository";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { InMemoryStore } from "./in-memory-persistence";

/** Повторяет eligibility и durable dedup для тестов с управляемыми часами и откатом. */
export class InMemoryEventRemindersRepository implements EventRemindersRepository {
  constructor(private readonly store: InMemoryStore) {}

  /** Отбирает события только при наличии подходящего недоставленного получателя. */
  async findDueEventIds(limit: number): Promise<number[]> {
    return this.store.state.events
      .filter((event) =>
        ([24, 1] as const).some(
          (hours) => this.candidates(event, hours).length > 0,
        ),
      )
      .sort(
        (a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.id - b.id,
      )
      .slice(0, limit)
      .map((event) => event.id);
  }

  /** Возвращает публичный snapshot; внешняя in-memory транзакция уже сериализует записи. */
  async lockEvent(id: number): Promise<ReminderEvent | null> {
    const event = this.store.state.events.find((item) => item.id === id);
    return event
      ? structuredClone({
          id: event.id,
          title: event.title,
          startsAt: event.startsAt,
          startsAtSnapshot: event.startsAt.toISOString(),
          reminderScheduleVersion: event.reminderScheduleVersion,
          location: event.locationType === "online" ? "Онлайн" : event.location,
        })
      : null;
  }

  /** Перепроверяет актуальное состояние и сохраняет уведомление вместе с dedup-ключом. */
  async insertDue(
    event: ReminderEvent,
    hours: ReminderHours,
    content: ReminderContent,
    limit: number,
  ): Promise<number> {
    const current = this.store.state.events.find(
      (item) => item.id === event.id,
    );
    if (
      !current ||
      current.reminderScheduleVersion !== event.reminderScheduleVersion ||
      current.startsAt.getTime() !== event.startsAt.getTime()
    )
      return 0;
    const candidates = this.candidates(current, hours).slice(0, limit);
    for (const participation of candidates) {
      this.store.state.notifications.push(
        Object.assign(new Notification(), {
          id: ++this.store.state.notificationSequence,
          userId: participation.userId,
          type: content.type,
          title: content.title,
          body: content.body,
          link: `/events/${event.id}`,
          payload: {
            eventId: event.id,
            startsAt: event.startsAt.toISOString(),
            location: content.location,
            reminderHours: hours,
          },
          dedupKey: `event-reminder:${participation.id}:${event.reminderScheduleVersion}:${hours}h`,
          readAt: null,
          createdAt: this.store.clock.now(),
        }),
      );
    }
    return candidates.length;
  }

  private candidates(
    event: {
      id: number;
      status: EventStatus;
      startsAt: Date;
      reminderScheduleVersion: number;
    },
    hours: ReminderHours,
  ) {
    const remaining =
      event.startsAt.getTime() - this.store.clock.now().getTime();
    if (
      event.status !== EventStatus.Published ||
      remaining <= (hours === 24 ? 3_600_000 : 0) ||
      remaining > hours * 3_600_000
    )
      return [];
    return this.store.state.participations
      .filter((p) => {
        const profile = this.store.state.userProfiles.find(
          (item) => item.userId === p.userId,
        );
        const enabled =
          hours === 24
            ? profile?.eventReminder24hEnabled
            : profile?.eventReminder1hEnabled;
        return (
          p.eventId === event.id &&
          p.status === ParticipationStatus.Confirmed &&
          p.createdAt.getTime() <=
            event.startsAt.getTime() - hours * 3_600_000 &&
          enabled !== false &&
          !this.store.state.notifications.some(
            (n) =>
              n.dedupKey ===
              `event-reminder:${p.id}:${event.reminderScheduleVersion}:${hours}h`,
          )
        );
      })
      .sort((a, b) => a.id - b.id);
  }
}
