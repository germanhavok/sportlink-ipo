import { MigrationInterface, QueryRunner } from "typeorm";

/** Создаёт участия, сохраняя командные поля и приглашение без FK до появления их таблиц. */
export class Participations1762000300000 implements MigrationInterface {
  name = "Participations1762000300000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS event_participations (
        id SERIAL PRIMARY KEY,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        status TEXT NOT NULL,
        team_id INTEGER NULL,
        role_slot_id INTEGER NULL,
        message VARCHAR(500) NULL,
        answer VARCHAR(500) NULL,
        decision_reason VARCHAR(500) NULL,
        decided_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE RESTRICT,
        decided_at TIMESTAMPTZ NULL,
        invite_id INTEGER NULL,
        first_time BOOLEAN NOT NULL DEFAULT false,
        meet_request BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT event_participations_event_user_key UNIQUE (event_id, user_id),
        CONSTRAINT event_participations_status_check CHECK (
          status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'removed', 'waitlisted')
        )
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS event_participations_event_status_idx
      ON event_participations (event_id, status, id)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS event_participations_user_idx
      ON event_participations (user_id, id)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TABLE IF EXISTS event_participations");
  }
}
