import { MigrationInterface, QueryRunner } from "typeorm";

/** Добавляет добровольные публичные профили и хранение проверенных фотографий в PostgreSQL. */
export class UserPublicProfiles1792482014620 implements MigrationInterface {
  name = "UserPublicProfiles1792482014620";

  /** Создаёт таблицу с ограничениями размера фотографии и индексами отбора карточек. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE notifications DROP CONSTRAINT notifications_type_check`,
    );
    await queryRunner.query(`ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
      'application_received', 'participation_confirmed', 'participation_rejected',
      'participation_removed', 'event_changed', 'event_cancelled', 'event_moderated',
      'comment_reply', 'invitation_received', 'waitlist_promoted', 'event_edited_by_moderator',
      'post_published', 'post_hidden', 'event_reminder_24h', 'event_reminder_1h',
      'public_profile_approved', 'public_profile_hidden'
    ))`);
    await queryRunner.query(`CREATE TABLE user_public_profiles (
      user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      is_public boolean NOT NULL DEFAULT false,
      featured_opt_in boolean NOT NULL DEFAULT false,
      show_upcoming boolean NOT NULL DEFAULT false,
      bio varchar(300) NOT NULL DEFAULT '',
      quote varchar(200) NOT NULL DEFAULT '',
      photo bytea,
      photo_mime text,
      photo_event_id integer REFERENCES events(id) ON DELETE RESTRICT,
      featured_status text NOT NULL DEFAULT 'none',
      moderation_reason text,
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT user_public_profiles_status_check CHECK (featured_status IN ('none', 'pending', 'approved', 'hidden')),
      CONSTRAINT user_public_profiles_photo_check CHECK (
        (photo IS NULL AND photo_mime IS NULL AND photo_event_id IS NULL) OR
        (photo IS NOT NULL AND octet_length(photo) BETWEEN 1 AND 1048576 AND photo_mime IS NOT NULL AND photo_mime IN ('image/webp', 'image/jpeg', 'image/png') AND photo_event_id IS NOT NULL)
      )
    )`);
    await queryRunner.query(
      `CREATE INDEX user_public_profiles_moderation_idx ON user_public_profiles(featured_status, updated_at DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX user_public_profiles_featured_idx ON user_public_profiles(user_id) WHERE is_public = true AND featured_opt_in = true AND featured_status = 'approved'`,
    );
  }

  /** Удаляет таблицу профилей и сохраняет типы уведомлений постов, напоминаний и уже отправленную историю через NOT VALID. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE user_public_profiles`);
    await queryRunner.query(
      `ALTER TABLE notifications DROP CONSTRAINT notifications_type_check`,
    );
    await queryRunner.query(`ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
      'application_received', 'participation_confirmed', 'participation_rejected',
      'participation_removed', 'event_changed', 'event_cancelled', 'event_moderated',
      'comment_reply', 'invitation_received', 'waitlist_promoted', 'event_edited_by_moderator',
      'post_published', 'post_hidden', 'event_reminder_24h', 'event_reminder_1h'
    )) NOT VALID`);
  }
}
