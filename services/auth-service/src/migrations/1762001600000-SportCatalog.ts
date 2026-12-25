import { MigrationInterface, QueryRunner } from "typeorm";
import { SPORT_CATALOG_SEEDS } from "./sport-catalog-seeds";

/** Добавляет виды и терминологию; существующие идентификаторы сохраняются. */
export class SportCatalog1762001600000 implements MigrationInterface {
  name = "SportCatalog1762001600000";

  async up(runner: QueryRunner): Promise<void> {
    // Пользовательское предложение может совпадать с новым официальным видом.
    // Уникальность сохраняется отдельно внутри каждой части справочника.
    await runner.query(
      "ALTER TABLE sports DROP CONSTRAINT sports_normalized_name_key",
    );
    await runner.query(
      "CREATE UNIQUE INDEX sports_catalog_normalized_name_key ON sports (normalized_name) WHERE is_admin_defined",
    );
    await runner.query(
      "CREATE UNIQUE INDEX sports_custom_normalized_name_key ON sports (normalized_name) WHERE NOT is_admin_defined",
    );
    await runner.query(
      "ALTER TABLE sports ADD COLUMN is_popular boolean NOT NULL DEFAULT false",
    );
    await runner.query(`CREATE TABLE sport_terms (
      id serial PRIMARY KEY,
      sport_id int NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
      name text NOT NULL,
      text text NOT NULL,
      sort_order int NOT NULL DEFAULT 0,
      CONSTRAINT sport_terms_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
      CONSTRAINT sport_terms_text_length CHECK (char_length(btrim(text)) BETWEEN 1 AND 4000),
      CONSTRAINT sport_terms_order_nonnegative CHECK (sort_order >= 0)
    )`);
    await runner.query(
      "CREATE UNIQUE INDEX sport_terms_sport_name_unique ON sport_terms (sport_id, lower(btrim(name)))",
    );
    await runner.query(
      "CREATE INDEX sport_terms_order_idx ON sport_terms (sport_id, sort_order, id)",
    );
    for (const item of SPORT_CATALOG_SEEDS) {
      const normalized = item.name
        .trim()
        .toLocaleLowerCase("ru")
        .replace(/ё/g, "е");
      await runner.query(
        `INSERT INTO sports (name, normalized_name, is_system, is_admin_defined, is_popular)
         VALUES ($1, $2, true, true, $3)
         ON CONFLICT DO NOTHING RETURNING id`,
        [item.name, normalized, item.popular],
      );
      const matching: { id: number }[] = await runner.query(
        "SELECT id FROM sports WHERE normalized_name = $1 AND is_admin_defined = true",
        [normalized],
      );
      const id = matching[0]?.id;
      if (id === undefined) continue; // Совпавший пользовательский вариант не меняем.
      const format =
        item.template.format === "training"
          ? "coached_session"
          : item.template.format === "individual" ||
              item.template.format === "tournament"
            ? "open_group"
            : item.template.format;
      // Текущие официальные виды сохраняют ID и имя; их шаблон обновляем по каталогу.
      await runner.query(
        `UPDATE sports SET
        is_popular = $2, default_format = $3, default_registration_mode = 'free',
        default_min_participants = $4, default_max_participants = $5,
        default_team_count = $6, default_team_size = $7,
        default_duration_minutes = $8, equipment = $9::jsonb, roles = $10::jsonb,
        default_location_type = $11, locked_fields = $12::jsonb
        WHERE id = $1 AND is_admin_defined = true`,
        [
          id,
          item.popular,
          format,
          item.template.minParticipants,
          item.template.maxParticipants,
          item.template.teamCount,
          item.template.teamSize,
          item.template.durationMinutes,
          JSON.stringify(item.template.equipment),
          JSON.stringify(item.template.roles),
          item.template.locationType,
          JSON.stringify(item.template.lockedFields),
        ],
      );
      // Стартовые термины добавляем и к исходным видам; админские правки сохраняем.
      {
        for (const [sortOrder, term] of item.terms.entries()) {
          await runner.query(
            "INSERT INTO sport_terms (sport_id, name, text, sort_order) VALUES ($1,$2,$3,$4)",
            [id, term.name, term.text, sortOrder],
          );
        }
      }
    }
  }

  async down(runner: QueryRunner): Promise<void> {
    // Виды и связанные с ними мероприятия сохраняются при откате схемы.
    // Частичные индексы тоже остаются: после импорта могут существовать
    // пользовательский и официальный вид с одинаковым normalized_name.
    await runner.query("DROP TABLE sport_terms");
    await runner.query("ALTER TABLE sports DROP COLUMN is_popular");
  }
}
