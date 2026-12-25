import { MigrationInterface, QueryRunner } from "typeorm";

export const SYSTEM_SPORTS = [
  "Футбол",
  "Баскетбол",
  "Волейбол",
  "Хоккей",
  "Теннис",
  "Настольный теннис",
  "Бадминтон",
  "Шахматы",
  "Бег",
  "Велоспорт",
  "Плавание",
  "Йога",
  "Фитнес",
  "Зарядка",
  "Скандинавская ходьба",
  "Лыжи",
  "Скалолазание",
  "Единоборства",
  "Танцы",
  "Киберспорт",
] as const;

/**
 * Схема регистрации организаций: роли и даты у `users`, справочник
 * `sports` с системным списком, `organizations` со статусом допуска,
 * связь `organization_sports` и сессии `auth_sessions`.
 *
 * Миграция идемпотентна: её можно применить к БД, где часть объектов уже
 * есть. Существующие данные не меняются, колонка `users.refresh_token_hash`
 * остаётся. `down` удаляет новые таблицы и колонки вместе с их данными.
 */
export class AuthRegistration1760860800000 implements MigrationInterface {
  name = "AuthRegistration1760860800000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        login TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        refresh_token_hash TEXT
      )
    `);
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'`,
    );
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()`,
    );
    await queryRunner.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`,
    );
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'users_role_check' AND conrelid = 'users'::regclass
        ) THEN
          ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'organization', 'admin'));
        END IF;
      END
      $$
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS users_login_lower_idx ON users (lower(login))`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS sports (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        normalized_name TEXT NOT NULL,
        is_system BOOLEAN NOT NULL DEFAULT false,
        created_by_user_id INTEGER NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT sports_normalized_name_key UNIQUE (normalized_name),
        CONSTRAINT sports_created_by_user_id_fkey
          FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL
      )
    `);
    const values = SYSTEM_SPORTS.map(
      (_, index) => `($${index * 2 + 1}, $${index * 2 + 2}, true)`,
    ).join(", ");
    const parameters = SYSTEM_SPORTS.flatMap((name) => [
      name,
      name.toLowerCase().replace(/ё/g, "е"),
    ]);
    await queryRunner.query(
      `INSERT INTO sports (name, normalized_name, is_system) VALUES ${values} ON CONFLICT (normalized_name) DO NOTHING`,
      parameters,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS organizations (
        id SERIAL PRIMARY KEY,
        account_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        city TEXT NULL,
        contact_email TEXT NULL,
        contact_phone TEXT NULL,
        website TEXT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        rejection_reason TEXT NULL,
        reviewed_by_user_id INTEGER NULL,
        reviewed_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT organizations_account_id_key UNIQUE (account_id),
        CONSTRAINT organizations_account_id_fkey
          FOREIGN KEY (account_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT organizations_reviewed_by_user_id_fkey
          FOREIGN KEY (reviewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
        CONSTRAINT organizations_status_check CHECK (status IN ('pending', 'approved', 'rejected'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS organizations_status_created_at_idx ON organizations (status, created_at DESC)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS organization_sports (
        organization_id INTEGER NOT NULL,
        sport_id INTEGER NOT NULL,
        CONSTRAINT organization_sports_pkey PRIMARY KEY (organization_id, sport_id),
        CONSTRAINT organization_sports_organization_id_fkey
          FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
        CONSTRAINT organization_sports_sport_id_fkey
          FOREIGN KEY (sport_id) REFERENCES sports (id) ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS organization_sports_sport_id_idx ON organization_sports (sport_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS auth_sessions (
        id UUID PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ NULL,
        CONSTRAINT auth_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx ON auth_sessions (user_id)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS auth_sessions`);
    await queryRunner.query(`DROP TABLE IF EXISTS organization_sports`);
    await queryRunner.query(`DROP TABLE IF EXISTS organizations`);
    await queryRunner.query(`DROP TABLE IF EXISTS sports`);
    await queryRunner.query(`DROP INDEX IF EXISTS users_login_lower_idx`);
    await queryRunner.query(
      `ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`,
    );
    await queryRunner.query(
      `ALTER TABLE users DROP COLUMN IF EXISTS updated_at`,
    );
    await queryRunner.query(
      `ALTER TABLE users DROP COLUMN IF EXISTS created_at`,
    );
    await queryRunner.query(`ALTER TABLE users DROP COLUMN IF EXISTS role`);
  }
}
