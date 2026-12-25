import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Переводит встречи на публикацию сразу и бесплатное участие; миграцию запускает только оператор.
 * shortcut: старые координаты неизвестны; после их заполнения оператор валидирует events_location_check.
 */
export class EventsCore1762000200000 implements MigrationInterface {
  name = "EventsCore1762000200000";
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`ALTER TABLE events
      ADD COLUMN IF NOT EXISTS organization_id INTEGER REFERENCES organizations(id) ON DELETE RESTRICT,
      ADD COLUMN IF NOT EXISTS location_type TEXT NOT NULL DEFAULT 'offline',
      ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6),
      ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6),
      ADD COLUMN IF NOT EXISTS online_platform TEXT,
      ADD COLUMN IF NOT EXISTS private_info TEXT,
      ADD COLUMN IF NOT EXISTS allow_late_join BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS cancel_reason TEXT,
      ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS moderation_reason TEXT,
      ADD COLUMN IF NOT EXISTS moderated_by_user_id INTEGER REFERENCES users(id) ON DELETE RESTRICT,
      ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ`);
    await runner.query(
      "ALTER TABLE events DROP CONSTRAINT IF EXISTS events_status_check",
    );
    await runner.query(
      `UPDATE events SET status = 'cancelled', cancel_reason = 'Черновик снят при переходе на публикацию сразу', cancelled_at = now() WHERE status = 'draft'`,
    );
    await runner.query(
      "ALTER TABLE events ALTER COLUMN status SET DEFAULT 'published'",
    );
    await runner.query(
      "ALTER TABLE events ADD CONSTRAINT events_status_check CHECK (status IN ('published','cancelled','unpublished','deleted'))",
    );
    await runner.query(
      "ALTER TABLE events DROP CONSTRAINT IF EXISTS events_currency_check, DROP CONSTRAINT IF EXISTS events_price_check",
    );
    await runner.query(
      "UPDATE events SET price_minor = NULL, currency = NULL WHERE price_minor IS NOT NULL OR currency IS NOT NULL",
    );
    await runner.query(
      "ALTER TABLE events ADD CONSTRAINT events_price_check CHECK (price_minor IS NULL AND currency IS NULL)",
    );
    await runner.query(
      "ALTER TABLE events DROP CONSTRAINT IF EXISTS events_location_check",
    );
    await runner.query(`ALTER TABLE events ADD CONSTRAINT events_location_check CHECK (
      location_type IN ('offline','online')
      AND (latitude IS NULL OR latitude BETWEEN -90 AND 90)
      AND (longitude IS NULL OR longitude BETWEEN -180 AND 180)
      AND (status <> 'published' OR
        (location_type = 'offline' AND latitude IS NOT NULL AND longitude IS NOT NULL) OR
        (location_type = 'online' AND latitude IS NULL AND longitude IS NULL AND online_platform IS NOT NULL AND length(btrim(online_platform)) BETWEEN 1 AND 100))
    ) NOT VALID`);
    await runner.query(
      "CREATE INDEX IF NOT EXISTS events_organization_id_idx ON events (organization_id)",
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      "ALTER TABLE events DROP CONSTRAINT IF EXISTS events_status_check, DROP CONSTRAINT IF EXISTS events_location_check, DROP CONSTRAINT IF EXISTS events_price_check",
    );
    await runner.query(
      `UPDATE events SET status = CASE WHEN cancel_reason = 'Черновик снят при переходе на публикацию сразу' THEN 'draft' ELSE 'unpublished' END WHERE status = 'cancelled'`,
    );
    await runner.query(
      "ALTER TABLE events ALTER COLUMN status SET DEFAULT 'draft'",
    );
    await runner.query(
      "ALTER TABLE events ADD CONSTRAINT events_status_check CHECK (status IN ('draft','published','unpublished','deleted'))",
    );
    await runner.query(
      "ALTER TABLE events ADD CONSTRAINT events_price_check CHECK (price_minor IS NULL OR price_minor >= 0)",
    );
    await runner.query(
      `ALTER TABLE events ADD CONSTRAINT events_currency_check CHECK ((price_minor IS NULL AND currency IS NULL) OR (price_minor IS NOT NULL AND currency IS NOT NULL AND currency ~ '^[A-Z]{3}$'))`,
    );
    await runner.query("DROP INDEX IF EXISTS events_organization_id_idx");
    await runner.query(`ALTER TABLE events DROP COLUMN IF EXISTS organization_id, DROP COLUMN IF EXISTS location_type,
      DROP COLUMN IF EXISTS latitude, DROP COLUMN IF EXISTS longitude, DROP COLUMN IF EXISTS online_platform,
      DROP COLUMN IF EXISTS private_info, DROP COLUMN IF EXISTS allow_late_join,
      DROP COLUMN IF EXISTS cancel_reason, DROP COLUMN IF EXISTS cancelled_at,
      DROP COLUMN IF EXISTS moderation_reason, DROP COLUMN IF EXISTS moderated_by_user_id, DROP COLUMN IF EXISTS moderated_at`);
  }
}
