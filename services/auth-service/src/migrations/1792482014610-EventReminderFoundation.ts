import { MigrationInterface, QueryRunner } from "typeorm";

const LEGACY_TYPES = `'application_received', 'participation_confirmed', 'participation_rejected',
  'participation_removed', 'event_changed', 'event_cancelled', 'event_moderated',
  'comment_reply', 'invitation_received', 'waitlist_promoted', 'event_edited_by_moderator',
  'post_published', 'post_hidden'`;

/** Готовит настройки и дедупликацию напоминаний; откат приложения не требует отката схемы. */
export class EventReminderFoundation1792482014610 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE user_profiles
      ADD COLUMN event_reminder_24h_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN event_reminder_1h_enabled BOOLEAN NOT NULL DEFAULT TRUE`);
    await queryRunner.query(`ALTER TABLE events
      ADD COLUMN reminder_schedule_version INTEGER NOT NULL DEFAULT 1`);
    await queryRunner.query(`ALTER TABLE notifications
      ADD COLUMN dedup_key TEXT,
      ADD CONSTRAINT notifications_dedup_key_unique UNIQUE (dedup_key),
      DROP CONSTRAINT notifications_type_check,
      ADD CONSTRAINT notifications_type_check CHECK (type IN (
        ${LEGACY_TYPES}, 'event_reminder_24h', 'event_reminder_1h'
      ))`);
  }

  /** Отказывается терять настройки и историю; блокирует записи до проверки и удаления пустой схемы. */
  async down(queryRunner: QueryRunner): Promise<void> {
    const ownsTransaction = !queryRunner.isTransactionActive;
    if (ownsTransaction) await queryRunner.startTransaction();
    try {
      await queryRunner.query(
        `LOCK TABLE user_profiles, events, notifications IN ACCESS EXCLUSIVE MODE`,
      );
      await queryRunner.query(`DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM notifications WHERE dedup_key IS NOT NULL
          OR type IN ('event_reminder_24h', 'event_reminder_1h'))
          OR EXISTS (SELECT 1 FROM events WHERE reminder_schedule_version <> 1)
          OR EXISTS (SELECT 1 FROM user_profiles WHERE NOT event_reminder_24h_enabled OR NOT event_reminder_1h_enabled)
        THEN RAISE EXCEPTION 'Cannot revert event reminders without data loss; roll back application only and retain expanded schema';
        END IF;
      END $$`);
      await queryRunner.query(`ALTER TABLE notifications
        DROP CONSTRAINT notifications_type_check,
        ADD CONSTRAINT notifications_type_check CHECK (type IN (${LEGACY_TYPES})),
        DROP COLUMN dedup_key`);
      await queryRunner.query(
        `ALTER TABLE events DROP COLUMN reminder_schedule_version`,
      );
      await queryRunner.query(`ALTER TABLE user_profiles
        DROP COLUMN event_reminder_24h_enabled, DROP COLUMN event_reminder_1h_enabled`);
      if (ownsTransaction) await queryRunner.commitTransaction();
    } catch (error) {
      if (ownsTransaction) await queryRunner.rollbackTransaction();
      throw error;
    }
  }
}
