import { MigrationInterface, QueryRunner } from "typeorm";

/** Добавляет пуш-токены сессий без изменения существующих данных. */
export class PushTokens1762001400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS push_tokens (
        session_id UUID PRIMARY KEY REFERENCES auth_sessions(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token TEXT NOT NULL UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      "CREATE INDEX IF NOT EXISTS push_tokens_user_idx ON push_tokens (user_id)",
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TABLE IF EXISTS push_tokens");
  }
}
