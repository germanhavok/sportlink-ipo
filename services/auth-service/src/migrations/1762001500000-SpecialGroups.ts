import { MigrationInterface, QueryRunner } from "typeorm";

/** Prepared only: apply through the normal deployment migration process. */
export class SpecialGroups1762001500000 implements MigrationInterface {
  name = "SpecialGroups1762001500000";
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE special_groups (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
      description VARCHAR(500) NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 100000),
      is_archived BOOLEAN NOT NULL DEFAULT false
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX special_groups_normalized_name_unique
      ON special_groups (replace(lower(regexp_replace(btrim(name), '[[:space:]]+', ' ', 'g')), 'ё', 'е'))`);
    await queryRunner.query(`INSERT INTO special_groups (name, description, sort_order) VALUES
      ('Люди на колясках', 'Мероприятия с доступом и условиями для людей на колясках.', 10),
      ('Люди с ограничениями движения', 'Адаптированная нагрузка и условия для людей с ограничениями движения.', 20),
      ('Беременные', 'Занятия с условиями и нагрузкой, адаптированными для беременных.', 30),
      ('Слабовидящие', 'Условия участия, адаптированные для слабовидящих.', 40),
      ('Слабослышащие', 'Условия участия, адаптированные для слабослышащих.', 50),
      ('Люди 65+', 'Доступные занятия с учётом потребностей людей от 65 лет.', 60)`);
    await queryRunner.query(`ALTER TABLE events ADD COLUMN special_group_id INTEGER NULL
      REFERENCES special_groups(id) ON DELETE RESTRICT`);
    await queryRunner.query(`CREATE INDEX events_special_group_id_idx ON events(special_group_id)
      WHERE special_group_id IS NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE user_profiles ADD COLUMN preferred_special_group_ids INTEGER[] NOT NULL DEFAULT '{}'::integer[]`,
    );
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE user_profiles DROP COLUMN preferred_special_group_ids`,
    );
    await queryRunner.query(`ALTER TABLE events DROP COLUMN special_group_id`);
    await queryRunner.query(`DROP TABLE special_groups`);
  }
}
