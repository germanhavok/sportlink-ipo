import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Активности: расширение `sports` форматом по умолчанию и версией,
 * таблица `events` с форматом, режимом регистрации, статусом, временем,
 * ограничениями участников/возраста/цены и правилами совместимости полей.
 * Миграция применяется один раз, поэтому не маскирует несовместимость
 * через `IF NOT EXISTS`. `down` полностью откатывает изменения.
 */
export class Activities1761000000000 implements MigrationInterface {
  name = "Activities1761000000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE sports ADD COLUMN default_format TEXT NOT NULL DEFAULT 'open_group'`,
    );
    await queryRunner.query(
      `ALTER TABLE sports ADD CONSTRAINT sports_default_format_check CHECK (default_format IN ('open_group', 'player_game', 'head_to_head', 'coached_session', 'team'))`,
    );
    await queryRunner.query(
      `ALTER TABLE sports ADD COLUMN version INTEGER NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE sports ADD CONSTRAINT sports_version_check CHECK (version > 0)`,
    );

    await queryRunner.query(`
      CREATE TABLE events (
        id SERIAL PRIMARY KEY,
        sport_id INTEGER NOT NULL,
        organizer_user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        location TEXT NOT NULL,
        conditions TEXT NOT NULL DEFAULT '',
        format TEXT NOT NULL,
        registration_mode TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        starts_at TIMESTAMPTZ NOT NULL,
        ends_at TIMESTAMPTZ NULL,
        min_participants INTEGER NULL,
        max_participants INTEGER NULL,
        skill_level TEXT NULL,
        host_name TEXT NULL,
        min_age INTEGER NULL,
        max_age INTEGER NULL,
        price_minor INTEGER NULL,
        currency TEXT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT events_sport_id_fkey
          FOREIGN KEY (sport_id) REFERENCES sports (id) ON DELETE RESTRICT,
        CONSTRAINT events_organizer_user_id_fkey
          FOREIGN KEY (organizer_user_id) REFERENCES users (id) ON DELETE RESTRICT,
        CONSTRAINT events_format_check CHECK (format IN ('open_group', 'player_game', 'head_to_head', 'coached_session', 'team')),
        CONSTRAINT events_registration_mode_check CHECK (registration_mode IN ('free', 'application')),
        CONSTRAINT events_status_check CHECK (status IN ('draft', 'published', 'unpublished', 'deleted')),
        CONSTRAINT events_version_check CHECK (version > 0),
        CONSTRAINT events_title_check CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
        CONSTRAINT events_description_check CHECK (char_length(btrim(description)) BETWEEN 1 AND 10000),
        CONSTRAINT events_location_check CHECK (char_length(btrim(location)) BETWEEN 1 AND 500),
        CONSTRAINT events_conditions_check CHECK (char_length(btrim(conditions)) BETWEEN 0 AND 5000),
        CONSTRAINT events_skill_level_check CHECK (skill_level IS NULL OR char_length(btrim(skill_level)) BETWEEN 1 AND 200),
        CONSTRAINT events_host_name_check CHECK (host_name IS NULL OR char_length(btrim(host_name)) BETWEEN 1 AND 200),
        CONSTRAINT events_participants_check CHECK (
          (min_participants IS NULL OR min_participants > 0)
          AND (max_participants IS NULL OR max_participants > 0)
          AND (min_participants IS NULL OR max_participants IS NULL OR min_participants <= max_participants)
        ),
        CONSTRAINT events_ages_check CHECK (
          (min_age IS NULL OR min_age BETWEEN 0 AND 120)
          AND (max_age IS NULL OR max_age BETWEEN 0 AND 120)
          AND (min_age IS NULL OR max_age IS NULL OR min_age <= max_age)
        ),
        CONSTRAINT events_period_check CHECK (ends_at IS NULL OR ends_at > starts_at),
        CONSTRAINT events_price_check CHECK (price_minor IS NULL OR price_minor >= 0),
        CONSTRAINT events_currency_check CHECK (
          (price_minor IS NULL AND currency IS NULL)
          OR (price_minor IS NOT NULL AND currency IS NOT NULL AND currency ~ '^[A-Z]{3}$')
        ),
        CONSTRAINT events_format_rules_check CHECK (
          (format <> 'player_game' OR (min_participants IS NOT NULL AND max_participants IS NOT NULL))
          AND (format <> 'head_to_head' OR (min_participants IS NOT NULL AND max_participants IS NOT NULL AND min_participants BETWEEN 2 AND 4 AND max_participants BETWEEN 2 AND 4 AND skill_level IS NOT NULL))
          AND (format <> 'coached_session' OR (max_participants IS NOT NULL AND host_name IS NOT NULL))
          AND (format <> 'team' OR (registration_mode = 'application' AND min_participants IS NULL AND max_participants IS NULL))
        )
      )
    `);
    await queryRunner.query(
      `CREATE INDEX events_published_starts_at_id_idx ON events (starts_at, id) WHERE status = 'published'`,
    );
    await queryRunner.query(
      `CREATE INDEX events_sport_id_idx ON events (sport_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX events_organizer_user_id_starts_at_id_idx ON events (organizer_user_id, starts_at, id)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE events`);
    await queryRunner.query(
      `ALTER TABLE sports DROP CONSTRAINT sports_version_check`,
    );
    await queryRunner.query(`ALTER TABLE sports DROP COLUMN version`);
    await queryRunner.query(
      `ALTER TABLE sports DROP CONSTRAINT sports_default_format_check`,
    );
    await queryRunner.query(`ALTER TABLE sports DROP COLUMN default_format`);
  }
}
