import { MigrationInterface, QueryRunner } from "typeorm";
import { normalizeSportName } from "../sports/sport-name";
import {
  DEMO_ORGANIZER_LOGIN,
  DEMO_ORGANIZER_PASSWORD_HASH,
} from "./1762001200000-DemoEvents";
import { SPORT_CATALOG_DEMO_EVENTS } from "./data/sport-catalog-demo-events";

const titlePhrases = [
  "знакомство с дисциплиной",
  "практика техники",
  "тренировочная встреча",
  "любительская встреча",
  "повторение основ",
  "открытая практика",
] as const;

const titleFixes = SPORT_CATALOG_DEMO_EVENTS.flatMap((event) => {
  const match = /^(.+) — undefined (\d+)$/.exec(event.title);
  if (!match) return [];
  const ordinal = Number(match[2]);
  return [
    {
      sport_key: normalizeSportName(event.sport),
      old_title: event.title,
      new_title: `${event.sport} — ${titlePhrases[(ordinal - 1) % titlePhrases.length]} ${ordinal}`,
      starts_at: event.starts_at,
    },
  ];
});

/** Исправляет названия уже загруженных демо-встреч, сохраняя их ID и связи. */
export class SportCatalogEventTitles1792482014630 implements MigrationInterface {
  name = "SportCatalogEventTitles1792482014630";

  /** Меняет только встречи служебного организатора с точным старым названием и временем. */
  async up(runner: QueryRunner): Promise<void> {
    await this.changeTitles(runner, false);
  }

  /** Возвращает старые названия для корректного отката исходного набора демо-встреч. */
  async down(runner: QueryRunner): Promise<void> {
    await this.changeTitles(runner, true);
  }

  private async changeTitles(
    runner: QueryRunner,
    revert: boolean,
  ): Promise<void> {
    const rows: Array<{ id: number }> = await runner.query(
      "SELECT id FROM users WHERE login = $1 AND password_hash = $2 AND role = 'user' FOR UPDATE",
      [DEMO_ORGANIZER_LOGIN, DEMO_ORGANIZER_PASSWORD_HASH],
    );
    if (!rows[0])
      throw new Error("Служебный организатор sport.community не найден");
    await runner.query(
      `UPDATE events ev SET title = CASE WHEN $3 THEN f.old_title ELSE f.new_title END
       FROM jsonb_to_recordset($1::jsonb) AS f(
         sport_key text, old_title text, new_title text, starts_at text
       )
       JOIN sports s ON s.normalized_name = f.sport_key AND s.is_admin_defined
       WHERE ev.sport_id = s.id AND ev.organizer_user_id = $2
         AND ev.title = CASE WHEN $3 THEN f.new_title ELSE f.old_title END
         AND ev.starts_at = f.starts_at::timestamptz`,
      [JSON.stringify(titleFixes), rows[0].id, revert],
    );
  }
}
