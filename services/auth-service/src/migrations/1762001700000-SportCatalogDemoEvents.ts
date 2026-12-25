import { MigrationInterface, QueryRunner } from "typeorm";
import { normalizeSportName } from "../sports/sport-name";
import {
  DEMO_ORGANIZER_LOGIN,
  DEMO_ORGANIZER_PASSWORD_HASH,
} from "./1762001200000-DemoEvents";
import { SPORT_CATALOG_DEMO_EVENTS } from "./data/sport-catalog-demo-events";

const eventKeys = SPORT_CATALOG_DEMO_EVENTS.map((event) => ({
  sport_key: normalizeSportName(event.sport),
  title: event.title,
  starts_at: event.starts_at,
}));

/** Перезаливает только встречи служебного организатора; чужие встречи не меняет. */
export class SportCatalogDemoEvents1762001700000 implements MigrationInterface {
  name = "SportCatalogDemoEvents1762001700000";

  async up(queryRunner: QueryRunner): Promise<void> {
    const owner = await this.organizerId(queryRunner);
    const missing: Array<{ key: string }> = await queryRunner.query(
      `SELECT key FROM unnest($1::text[]) AS key WHERE NOT EXISTS (
        SELECT 1 FROM sports s WHERE s.normalized_name = key AND s.is_admin_defined
      )`,
      [[...new Set(eventKeys.map((event) => event.sport_key))]],
    );
    if (missing.length) {
      throw new Error(
        `Не найдены виды спорта: ${missing.map((row) => row.key).join(", ")}`,
      );
    }

    // Встречи прежнего набора принадлежат только этому недоступному для входа аккаунту.
    await queryRunner.query(
      "DELETE FROM event_participations WHERE event_id IN (SELECT id FROM events WHERE organizer_user_id = $1)",
      [owner],
    );
    await queryRunner.query(
      "DELETE FROM event_bans WHERE event_id IN (SELECT id FROM events WHERE organizer_user_id = $1)",
      [owner],
    );
    await queryRunner.query("DELETE FROM events WHERE organizer_user_id = $1", [
      owner,
    ]);

    const rows = SPORT_CATALOG_DEMO_EVENTS.map((event) => ({
      ...event,
      sport_key: normalizeSportName(event.sport),
    }));
    await queryRunner.query(
      `WITH source AS (
        SELECT * FROM jsonb_to_recordset($1::jsonb) AS e(
          sport_key text, title text, description text, location text, conditions text,
          format text, registration_mode text, starts_at text, ends_at text,
          min_participants integer, max_participants integer, skill_level text,
          host_name text, status text, location_type text, latitude numeric,
          longitude numeric, online_platform text, level_min text, level_max text,
          beginner_friendly boolean, team_count integer, team_size integer
        )
      ), inserted AS (
        INSERT INTO events (
          sport_id, organizer_user_id, title, description, location, conditions,
          format, registration_mode, status, starts_at, ends_at,
          min_participants, max_participants, skill_level, host_name,
          location_type, latitude, longitude, online_platform, level_min, level_max,
          beginner_friendly, team_count, team_size
        )
        SELECT s.id, $2, e.title, e.description, e.location, e.conditions,
          e.format, e.registration_mode, e.status,
          e.starts_at::timestamptz,
          e.ends_at::timestamptz,
          e.min_participants, e.max_participants, e.skill_level, e.host_name,
          e.location_type, e.latitude, e.longitude, e.online_platform,
          e.level_min, e.level_max, e.beginner_friendly, e.team_count, e.team_size
        FROM source e JOIN sports s ON s.normalized_name = e.sport_key AND s.is_admin_defined
        RETURNING id, format, team_count, team_size
      )
      INSERT INTO event_teams (event_id, name, capacity)
      SELECT e.id, 'Команда ' || n, e.team_size
      FROM inserted e CROSS JOIN LATERAL generate_series(1, e.team_count) AS n
      WHERE e.format = 'player_game'`,
      [JSON.stringify(rows), owner],
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const owner = await this.organizerId(queryRunner);
    const parameters = [JSON.stringify(eventKeys), owner];
    const target = `SELECT ev.id FROM events ev
      JOIN sports s ON s.id = ev.sport_id
      JOIN jsonb_to_recordset($1::jsonb) AS e(sport_key text, title text, starts_at text)
        ON e.sport_key = s.normalized_name AND e.title = ev.title
        AND ev.starts_at = e.starts_at::timestamptz
      WHERE ev.organizer_user_id = $2`;
    await queryRunner.query(
      `DELETE FROM event_participations WHERE event_id IN (${target})`,
      parameters,
    );
    await queryRunner.query(
      `DELETE FROM event_bans WHERE event_id IN (${target})`,
      parameters,
    );
    await queryRunner.query(
      `DELETE FROM events WHERE id IN (${target})`,
      parameters,
    );
  }

  private async organizerId(queryRunner: QueryRunner): Promise<number> {
    const rows: Array<{ id: number }> = await queryRunner.query(
      "SELECT id FROM users WHERE login = $1 AND password_hash = $2 AND role = 'user' FOR UPDATE",
      [DEMO_ORGANIZER_LOGIN, DEMO_ORGANIZER_PASSWORD_HASH],
    );
    if (!rows[0])
      throw new Error("Служебный организатор sport.community не найден");
    return rows[0].id;
  }
}
