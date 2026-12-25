import { MigrationInterface, QueryRunner } from "typeorm";

/** Добавляет блокировки записи на отдельное мероприятие, не меняя существующие участия. */
export class EventBans1762000800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS event_bans (
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        reason VARCHAR(500) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (event_id, user_id)
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TABLE IF EXISTS event_bans");
  }
}
