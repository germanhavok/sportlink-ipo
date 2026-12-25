import { MigrationInterface, QueryRunner } from "typeorm";

/** Создаёт ссылки-приглашения; команды и роли получат внешние ключи после появления их таблиц. */
export class EventInvites1762000850000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS event_invites (
        id SERIAL PRIMARY KEY,
        event_id integer NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        token text NOT NULL CHECK (token ~ '^[A-Za-z0-9_-]{43}$'),
        label text CHECK (char_length(label) <= 100),
        team_id integer,
        role_slot_id integer,
        max_uses integer NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 100),
        used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0 AND used_count <= max_uses),
        expires_at timestamptz,
        revoked_at timestamptz,
        created_by_user_id integer NOT NULL REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      "CREATE UNIQUE INDEX IF NOT EXISTS event_invites_token_uq ON event_invites(token)",
    );
    await queryRunner.query(
      "CREATE INDEX IF NOT EXISTS event_invites_event_id_idx ON event_invites(event_id)",
    );
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_participations_invite_fk' AND conrelid = 'event_participations'::regclass) THEN
          ALTER TABLE event_participations ADD CONSTRAINT event_participations_invite_fk
            FOREIGN KEY (invite_id) REFERENCES event_invites(id) ON DELETE SET NULL;
        END IF;
      END $$
    `);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "ALTER TABLE event_participations DROP CONSTRAINT IF EXISTS event_participations_invite_fk",
    );
    await queryRunner.query("DROP TABLE IF EXISTS event_invites");
  }
}
