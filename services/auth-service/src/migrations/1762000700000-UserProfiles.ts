import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Профиль участника (E1): настройки подбора `user_profiles` и интересы к
 * официальным видам спорта `user_sport_interests`. Таблицы новые, поэтому
 * `up` идемпотентна (`IF NOT EXISTS`). Удобное время —
 * `int4multirange` в минутах недели по Москве (PostgreSQL ≥ 14), только
 * внутри недели `[0, 10080)`. `search_radius_km` равен `NULL`,
 * пока участник не выбрал радиус, — API отдаёт вместо него 10 км. При
 * удалении пользователя или вида спорта связанные строки удаляются.
 * `down` удаляет обе таблицы.
 */
export class UserProfiles1762000700000 implements MigrationInterface {
  name = "UserProfiles1762000700000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id INTEGER PRIMARY KEY,
        search_radius_km INTEGER NULL,
        preferred_time_ranges INT4MULTIRANGE NOT NULL DEFAULT '{}'::int4multirange,
        onboarding_completed_at TIMESTAMPTZ NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT user_profiles_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT user_profiles_search_radius_km_check
          CHECK (search_radius_km IS NULL OR search_radius_km BETWEEN 1 AND 50),
        CONSTRAINT user_profiles_preferred_time_ranges_check
          CHECK (preferred_time_ranges <@ int4multirange(int4range(0, 10080)))
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_sport_interests (
        user_id INTEGER NOT NULL,
        sport_id INTEGER NOT NULL,
        level TEXT NULL,
        role_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
        CONSTRAINT user_sport_interests_pkey PRIMARY KEY (user_id, sport_id),
        CONSTRAINT user_sport_interests_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT user_sport_interests_sport_id_fkey
          FOREIGN KEY (sport_id) REFERENCES sports (id) ON DELETE CASCADE,
        CONSTRAINT user_sport_interests_level_check
          CHECK (level IS NULL OR level IN ('beginner', 'intermediate', 'advanced')),
        CONSTRAINT user_sport_interests_role_codes_check
          CHECK (jsonb_typeof(role_codes) = 'array')
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS user_sport_interests_sport_id_idx ON user_sport_interests (sport_id)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS user_sport_interests`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_profiles`);
  }
}
