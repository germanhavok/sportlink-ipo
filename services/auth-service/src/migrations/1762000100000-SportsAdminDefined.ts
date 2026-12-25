import { MigrationInterface, QueryRunner } from "typeorm";

/** Отделяет официальный справочник от прежних предложений без переноса строк и связей. */
export class SportsAdminDefined1762000100000 implements MigrationInterface {
  /** Добавляет признак и индексы; сохраняет уже принятые варианты при повторном выполнении. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE sports ADD COLUMN IF NOT EXISTS is_admin_defined boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `UPDATE sports SET is_admin_defined = is_system OR COALESCE(created_by_user_id IN (SELECT id FROM users WHERE role = 'admin'), false) WHERE NOT is_admin_defined`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS sports_catalog_name_idx ON sports (name) WHERE is_admin_defined`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS sports_custom_normalized_idx ON sports (normalized_name) WHERE NOT is_admin_defined`,
    );
  }
  /** Удаляет только добавленные индексы и признак, сохраняя все виды спорта. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS sports_custom_normalized_idx`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS sports_catalog_name_idx`);
    await queryRunner.query(
      `ALTER TABLE sports DROP COLUMN IF EXISTS is_admin_defined`,
    );
  }
}
