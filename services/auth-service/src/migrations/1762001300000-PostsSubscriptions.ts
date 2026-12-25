import { MigrationInterface, QueryRunner } from "typeorm";
const previousTypes = `'application_received', 'participation_confirmed', 'participation_rejected', 'participation_removed', 'event_changed', 'event_cancelled', 'event_moderated', 'comment_reply', 'invitation_received', 'waitlist_promoted', 'event_edited_by_moderator'`;
/** Новые профили по умолчанию закрыты. Миграция не меняет прежние настройки подбора. */
export class PostsSubscriptions1762001300000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE user_profiles ADD COLUMN is_public BOOLEAN NOT NULL DEFAULT false`,
    );
    await q.query(`CREATE TABLE posts (
      id SERIAL PRIMARY KEY,
      author_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL DEFAULT '' CHECK (char_length(text) <= 5000),
      photo BYTEA,
      photo_mime TEXT,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden','deleted')),
      hidden_reason TEXT,
      hidden_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      hidden_at TIMESTAMPTZ,
      deleted_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT posts_content_check CHECK (status = 'deleted' OR char_length(btrim(text)) > 0 OR photo IS NOT NULL),
      CONSTRAINT posts_photo_check CHECK ((photo IS NULL AND photo_mime IS NULL) OR
        (photo IS NOT NULL AND photo_mime IS NOT NULL AND octet_length(photo) BETWEEN 1 AND 1048576 AND photo_mime IN ('image/jpeg','image/png','image/webp'))),
      CONSTRAINT posts_hidden_check CHECK (status <> 'hidden' OR (hidden_reason IS NOT NULL AND char_length(btrim(hidden_reason)) BETWEEN 5 AND 1000 AND hidden_at IS NOT NULL)),
      CONSTRAINT posts_deleted_check CHECK ((status = 'deleted') = (deleted_at IS NOT NULL))
    )`);
    await q.query(
      `CREATE INDEX posts_author_public_idx ON posts (author_user_id, id DESC) WHERE status = 'published'`,
    );
    await q.query(
      `CREATE INDEX posts_public_id_idx ON posts (id DESC) WHERE status = 'published'`,
    );
    await q.query(`CREATE TABLE author_subscriptions (
      follower_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (follower_user_id, author_user_id),
      CHECK (follower_user_id <> author_user_id)
    )`);
    await q.query(
      `CREATE INDEX author_subscriptions_author_idx ON author_subscriptions (author_user_id, follower_user_id)`,
    );
    await q.query(
      `ALTER TABLE notifications DROP CONSTRAINT notifications_type_check`,
    );
    await q.query(
      `ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (${previousTypes}, 'post_published', 'post_hidden'))`,
    );
  }
  /** Откат удаляет посты, подписки и их уведомления. Прежние уведомления/профили сохраняются. */
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      `DELETE FROM notifications WHERE type IN ('post_published', 'post_hidden')`,
    );
    await q.query(
      `ALTER TABLE notifications DROP CONSTRAINT notifications_type_check`,
    );
    await q.query(
      `ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (${previousTypes}))`,
    );
    await q.query(`DROP TABLE author_subscriptions`);
    await q.query(`DROP TABLE posts`);
    await q.query(`ALTER TABLE user_profiles DROP COLUMN is_public`);
  }
}
