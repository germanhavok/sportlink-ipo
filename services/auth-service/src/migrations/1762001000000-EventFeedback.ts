import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Отзывы о мероприятиях (E2.2): «Не подходит» с причиной и оценки после
 * мероприятия. Таблица новая, поэтому `up` идемпотентна (`IF NOT EXISTS`).
 * Один отзыв каждого типа на пару участник–мероприятие; причина обязательна
 * только у `not_interested`. Индекс по `(user_id, created_at)` — для чтения
 * отказов за последние 90 дней при подборе. `down` удаляет таблицу.
 */
export class EventFeedback1762001000000 implements MigrationInterface {
  name = "EventFeedback1762001000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS event_feedback (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        event_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        reason TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT event_feedback_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT event_feedback_event_id_fkey
          FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
        CONSTRAINT event_feedback_user_event_type_key
          UNIQUE (user_id, event_id, type),
        CONSTRAINT event_feedback_type_check
          CHECK (type IN ('not_interested', 'liked', 'disliked')),
        CONSTRAINT event_feedback_reason_check
          CHECK (reason IS NULL OR reason IN ('too_far', 'bad_time', 'wrong_level', 'not_my_sport', 'other')),
        CONSTRAINT event_feedback_reason_required_check
          CHECK ((type = 'not_interested') = (reason IS NOT NULL))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS event_feedback_user_created_idx ON event_feedback (user_id, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS event_feedback_event_id_idx ON event_feedback (event_id)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TABLE IF EXISTS event_feedback");
  }
}
