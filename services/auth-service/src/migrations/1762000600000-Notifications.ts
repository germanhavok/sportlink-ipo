import { MigrationInterface, QueryRunner } from "typeorm";

/** Добавляет личные уведомления и индексы для колокольчика без изменения существующих данных. */
export class Notifications1762000600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL CHECK (type IN (
          'application_received', 'participation_confirmed', 'participation_rejected',
          'participation_removed', 'event_changed', 'event_cancelled', 'event_moderated',
          'comment_reply', 'invitation_received', 'waitlist_promoted', 'event_edited_by_moderator'
        )),
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        link TEXT,
        payload JSONB,
        read_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      "CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON notifications (user_id, created_at DESC, id DESC)",
    );
    await queryRunner.query(
      "CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON notifications (user_id) WHERE read_at IS NULL",
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TABLE IF EXISTS notifications");
  }
}
