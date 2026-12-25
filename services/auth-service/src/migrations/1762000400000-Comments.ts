import { MigrationInterface, QueryRunner } from "typeorm";

/** Создаёт обсуждение с ответами первого уровня, причинами модерации и маркером удаления автором. */
export class Comments1762000400000 implements MigrationInterface {
  name = "Comments1762000400000";
  /** Создаёт таблицу и индексы без повторного создания существующих объектов. */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS event_comments (
      id SERIAL PRIMARY KEY,
      event_id integer NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      author_user_id integer NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      parent_id integer REFERENCES event_comments(id) ON DELETE RESTRICT,
      body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
      status text NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
      hidden_reason text CHECK (hidden_reason IS NULL OR char_length(hidden_reason) BETWEEN 5 AND 500),
      hidden_by_user_id integer REFERENCES users(id) ON DELETE SET NULL,
      hidden_at timestamptz,
      deleted_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS event_comments_event_created_idx ON event_comments (event_id, created_at, id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS event_comments_parent_idx ON event_comments (parent_id)`,
    );
  }
  /** Удаляет таблицу обсуждения вместе с её индексами, не затрагивая мероприятия и пользователей. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS event_comments`);
  }
}
