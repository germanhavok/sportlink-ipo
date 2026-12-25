import { MigrationInterface, QueryRunner } from "typeorm";
import { normalizeSportName } from "../sports/sport-name";
import { DEMO_EVENTS } from "./data/demo-events";

/** Служебный организатор демо-мероприятий: обычный `user`, под которым нельзя войти. */
export const DEMO_ORGANIZER_LOGIN = "sport.community";
export const DEMO_ORGANIZER_NAME = "Спортивное Сообщество";
/**
 * Не формат `scrypt$соль$хэш` — `verifyPassword` для него всегда `false`.
 * Одновременно метка «аккаунт создан миграцией»: чужой аккаунт с тем же логином не используется и не удаляется.
 */
export const DEMO_ORGANIZER_PASSWORD_HASH = "!service-account:login-disabled";

/**
 * Строки набора с ключом вида спорта `sport_key` = `sports.normalized_name`. Ключ считается в коде,
 * а не через SQL `lower()`: тот зависит от локали БД и в `C` не переводит кириллицу в нижний регистр.
 */
function withSportKeys<T extends { sport: string }>(
  rows: readonly T[],
): Array<T & { sport_key: string }> {
  return rows.map((row) => ({
    ...row,
    sport_key: normalizeSportName(row.sport),
  }));
}

const MOSCOW_TIME = (column: string) =>
  `${column}::timestamp AT TIME ZONE 'Europe/Moscow'`;

/** Мероприятия набора этого организатора: совпадение по виду спорта, названию и началу. */
const TARGET_EVENTS = `
  SELECT ev.id
  FROM events ev
  JOIN users u ON u.id = ev.organizer_user_id AND u.login = $2 AND u.password_hash = $3
  JOIN sports s ON s.id = ev.sport_id
  JOIN jsonb_to_recordset($1::jsonb) AS e(sport_key text, title text, starts_at text)
    ON s.normalized_name = e.sport_key
    AND ev.title = e.title
    AND ev.starts_at = ${MOSCOW_TIME("e.starts_at")}`;

/**
 * Импортирует 2208 демо-мероприятий в Москве на октябрь–декабрь 2026 (набор `generate-sql.mjs`)
 * от служебного организатора «Спортивное Сообщество» и создаёт «Команда 1/2» для `player_game`.
 *
 * Повторный запуск не дублирует: совпадения по виду спорта, названию и началу пропускаются,
 * существующие строки не обновляются. Нет официального вида спорта из набора или логин занят
 * чужим аккаунтом — ошибка без записи. `down` удаляет только мероприятия набора этого
 * организатора вместе с записями и блокировками на них, затем — сам аккаунт, если у него
 * не осталось мероприятий.
 */
export class DemoEvents1762001200000 implements MigrationInterface {
  name = "DemoEvents1762001200000";

  async up(queryRunner: QueryRunner): Promise<void> {
    const organizerId = await this.ensureOrganizer(queryRunner);
    await this.assertSportsExist(queryRunner);
    await queryRunner.query(
      `
      WITH source AS (
        SELECT * FROM jsonb_to_recordset($1::jsonb) AS e(
          sport_key text, title text, description text, location text, conditions text,
          format text, registration_mode text, starts_at text, ends_at text,
          min_participants integer, max_participants integer, skill_level text,
          host_name text, min_age integer, max_age integer, status text,
          latitude numeric, longitude numeric, level_min text, level_max text,
          beginner_friendly boolean, team_count integer, team_size integer
        )
      ), inserted AS (
        INSERT INTO events (
          sport_id, organizer_user_id, title, description, location, conditions,
          format, registration_mode, status, starts_at, ends_at,
          min_participants, max_participants, skill_level, host_name, min_age, max_age,
          location_type, latitude, longitude, level_min, level_max, beginner_friendly,
          team_count, team_size
        )
        SELECT s.id, $2, e.title, e.description, e.location, e.conditions,
          e.format, e.registration_mode, e.status,
          ${MOSCOW_TIME("e.starts_at")}, ${MOSCOW_TIME("e.ends_at")},
          e.min_participants, e.max_participants, e.skill_level, e.host_name, e.min_age, e.max_age,
          'offline', e.latitude, e.longitude, e.level_min, e.level_max, e.beginner_friendly,
          e.team_count, e.team_size
        FROM source e
        JOIN sports s ON s.normalized_name = e.sport_key AND s.is_admin_defined
        WHERE NOT EXISTS (
          SELECT 1 FROM events existing
          WHERE existing.sport_id = s.id
            AND existing.title = e.title
            AND existing.starts_at = ${MOSCOW_TIME("e.starts_at")}
        )
        RETURNING id, format, team_count, team_size
      )
      INSERT INTO event_teams (event_id, name, capacity)
      SELECT e.id, 'Команда ' || n, e.team_size
      FROM inserted e CROSS JOIN LATERAL generate_series(1, e.team_count) AS n
      WHERE e.format = 'player_game'`,
      [JSON.stringify(withSportKeys(DEMO_EVENTS)), organizerId],
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const parameters = [
      JSON.stringify(
        withSportKeys(DEMO_EVENTS).map(({ sport_key, title, starts_at }) => ({
          sport_key,
          title,
          starts_at,
        })),
      ),
      DEMO_ORGANIZER_LOGIN,
      DEMO_ORGANIZER_PASSWORD_HASH,
    ];
    // Записи и блокировки ссылаются на events с ON DELETE RESTRICT; команды,
    // приглашения, обсуждение и отзывы удаляются каскадом.
    await queryRunner.query(
      `DELETE FROM event_participations WHERE event_id IN (${TARGET_EVENTS})`,
      parameters,
    );
    await queryRunner.query(
      `DELETE FROM event_bans WHERE event_id IN (${TARGET_EVENTS})`,
      parameters,
    );
    await queryRunner.query(
      `DELETE FROM events WHERE id IN (${TARGET_EVENTS})`,
      parameters,
    );
    await queryRunner.query(
      `DELETE FROM users u WHERE u.login = $1 AND u.password_hash = $2
        AND NOT EXISTS (SELECT 1 FROM events ev WHERE ev.organizer_user_id = u.id)`,
      [DEMO_ORGANIZER_LOGIN, DEMO_ORGANIZER_PASSWORD_HASH],
    );
  }

  /** Создаёт служебного организатора, если его нет, и возвращает его id. */
  private async ensureOrganizer(queryRunner: QueryRunner): Promise<number> {
    await queryRunner.query(
      `INSERT INTO users (login, name, password_hash, role) VALUES ($1, $2, $3, 'user')
        ON CONFLICT (login) DO NOTHING`,
      [DEMO_ORGANIZER_LOGIN, DEMO_ORGANIZER_NAME, DEMO_ORGANIZER_PASSWORD_HASH],
    );
    const rows: Array<{ id: number; role: string; password_hash: string }> =
      await queryRunner.query(
        `SELECT id, role, password_hash FROM users WHERE login = $1 FOR UPDATE`,
        [DEMO_ORGANIZER_LOGIN],
      );
    const account = rows[0];
    if (
      !account ||
      account.role !== "user" ||
      account.password_hash !== DEMO_ORGANIZER_PASSWORD_HASH
    ) {
      throw new Error(
        `Логин "${DEMO_ORGANIZER_LOGIN}" занят другим аккаунтом — демо-мероприятия не импортированы.`,
      );
    }
    return account.id;
  }

  /** Каждый вид спорта набора должен быть официальным видом справочника. */
  private async assertSportsExist(queryRunner: QueryRunner): Promise<void> {
    const names = new Map(
      DEMO_EVENTS.map(({ sport }) => [normalizeSportName(sport), sport]),
    );
    const missing: Array<{ key: string }> = await queryRunner.query(
      `SELECT key FROM unnest($1::text[]) AS key
        WHERE NOT EXISTS (
          SELECT 1 FROM sports s WHERE s.normalized_name = key AND s.is_admin_defined
        )`,
      [[...names.keys()].sort()],
    );
    if (missing.length > 0) {
      const list = missing
        .map(({ key }) => names.get(key) ?? key)
        .sort()
        .join(", ");
      throw new Error(
        `Нет официального вида спорта: ${list}. Демо-мероприятия не импортированы.`,
      );
    }
  }
}
