import { MigrationInterface, QueryRunner } from "typeorm";

/** Добавляет постоянную защиту пакетных повторов от дублирующих запросов. */
export class EventDuplications1792482014640 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE event_duplications (
      organizer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      request_id UUID NOT NULL,
      fingerprint TEXT NOT NULL,
      event_ids INTEGER[] NOT NULL,
      PRIMARY KEY (organizer_user_id, request_id),
      CHECK (cardinality(event_ids) BETWEEN 1 AND 12)
    )`);
  }

  /** Сохраняет историю выполненных запросов при откате приложения. */
  async down(queryRunner: QueryRunner): Promise<void> {
    const ownsTransaction = !queryRunner.isTransactionActive;
    if (ownsTransaction) await queryRunner.startTransaction();
    try {
      await queryRunner.query(
        "LOCK TABLE event_duplications IN ACCESS EXCLUSIVE MODE",
      );
      await queryRunner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM event_duplications) THEN
        RAISE EXCEPTION 'Cannot revert event duplications without losing idempotency history; retain expanded schema';
      END IF;
    END $$`);
      await queryRunner.query("DROP TABLE event_duplications");
      if (ownsTransaction) await queryRunner.commitTransaction();
    } catch (error) {
      if (ownsTransaction) await queryRunner.rollbackTransaction();
      throw error;
    }
  }
}
