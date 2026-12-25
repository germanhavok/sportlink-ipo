import { EntityManager } from "typeorm";
import {
  EventRemindersRepository,
  ReminderContent,
  ReminderEvent,
  ReminderHours,
  REMINDER_KINDS,
} from "./event-reminders.repository";

function dueWindow(hours: ReminderHours): string {
  return hours === 24
    ? "e.starts_at > statement_timestamp() + interval '1 hour' AND e.starts_at <= statement_timestamp() + interval '24 hours'"
    : "e.starts_at > statement_timestamp() AND e.starts_at <= statement_timestamp() + interval '1 hour'";
}

function dedupKey(hours: ReminderHours): string {
  return `'event-reminder:' || p.id || ':' || e.reminder_schedule_version || ':${hours}h'`;
}

function eligibleParticipant(hours: ReminderHours): string {
  return `p.event_id = e.id AND p.status = 'confirmed'
    AND p.created_at <= e.starts_at - interval '${hours} hours'
    AND COALESCE(up.event_reminder_${hours}h_enabled, TRUE)
    AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.dedup_key = ${dedupKey(hours)})`;
}

/** Записывает напоминание как саму доставку, без отдельного sent-флага и check-then-save. */
export class TypeOrmEventRemindersRepository implements EventRemindersRepository {
  constructor(private readonly manager: EntityManager) {}

  /** Отбирает события по индексируемым окнам, исключая завершённые и выключенные до LIMIT. */
  async findDueEventIds(limit: number): Promise<number[]> {
    const rows: { id: number }[] = await this.manager.query(
      `SELECT e.id FROM events e
       WHERE e.status = 'published' AND (
         ${REMINDER_KINDS.map(
           (hours) => `(${dueWindow(hours)} AND EXISTS (
           SELECT 1 FROM event_participations p
           LEFT JOIN user_profiles up ON up.user_id = p.user_id
           WHERE ${eligibleParticipant(hours)}
         ))`,
         ).join(" OR ")}
       ) ORDER BY e.starts_at, e.id LIMIT $1`,
      [limit],
    );
    return rows.map((row) => row.id);
  }

  /**
   * Сериализует доставку с изменением события и участников, не ожидая другого worker.
   * Сохраняет точный SQL timestamp для финальной проверки без потери микросекунд в JS Date.
   */
  async lockEvent(id: number): Promise<ReminderEvent | null> {
    const rows: ReminderEvent[] = await this.manager.query(
      `SELECT e.id, e.title, e.starts_at AS "startsAt", e.starts_at::text AS "startsAtSnapshot",
         CASE WHEN e.location_type = 'online' THEN 'Онлайн' ELSE e.location END AS location,
         e.reminder_schedule_version AS "reminderScheduleVersion"
       FROM events e WHERE e.id = $1
       FOR UPDATE OF e SKIP LOCKED`,
      [id],
    );
    return rows[0] ?? null;
  }

  /**
   * Повторно проверяет статус, поколение, вход и настройки в финальном INSERT SELECT.
   * Вызывается под блокировкой события в READ COMMITTED: opt-out, завершённый до
   * snapshot этого statement, побеждает. Время берёт в начале финального statement, не транзакции.
   */
  async insertDue(
    event: ReminderEvent,
    hours: ReminderHours,
    content: ReminderContent,
    limit: number,
  ): Promise<number> {
    const rows: { id: number }[] = await this.manager.query(
      `INSERT INTO notifications (user_id, type, title, body, link, payload, dedup_key, created_at)
       SELECT p.user_id, $4, $5, $6, '/events/' || e.id,
         jsonb_build_object('eventId', e.id, 'startsAt', $3::text, 'location', $7::text, 'reminderHours', ${hours}),
         ${dedupKey(hours)}, statement_timestamp()
       FROM events e
       JOIN event_participations p ON p.event_id = e.id
       LEFT JOIN user_profiles up ON up.user_id = p.user_id
       WHERE e.id = $1 AND e.reminder_schedule_version = $2 AND e.starts_at = $9::timestamptz
         AND e.status = 'published' AND ${dueWindow(hours)}
         AND ${eligibleParticipant(hours)}
       ORDER BY p.id LIMIT $8
       ON CONFLICT (dedup_key) DO NOTHING RETURNING id`,
      [
        event.id,
        event.reminderScheduleVersion,
        event.startsAt.toISOString(),
        content.type,
        content.title,
        content.body,
        content.location,
        limit,
        event.startsAtSnapshot,
      ],
    );
    return rows.length;
  }
}
