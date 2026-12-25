import { MigrationInterface, QueryRunner } from "typeorm";

interface SportDefaults {
  name: string;
  format: "open_group" | "coached_session" | "head_to_head" | "player_game";
  min: number;
  max: number;
  minutes: number;
  equipment: string[];
  roles: { code: string; name: string; defaultCount: number }[];
  teams?: number;
  size?: number;
  levelMin?: "beginner";
}

const defaults: readonly SportDefaults[] = [
  {
    name: "Бег",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 60,
    equipment: ["Беговая обувь", "Одежда по погоде"],
    roles: [{ code: "runner", name: "Бегун", defaultCount: 30 }],
  },
  {
    name: "Воркаут",
    format: "open_group",
    min: 2,
    max: 20,
    minutes: 60,
    equipment: ["Спортивная одежда", "Спортивная обувь"],
    roles: [{ code: "participant", name: "Участник", defaultCount: 20 }],
  },
  {
    name: "Дартс",
    format: "head_to_head",
    min: 2,
    max: 4,
    minutes: 60,
    levelMin: "beginner",
    equipment: ["Дротики (если не предоставляет организатор)"],
    roles: [{ code: "player", name: "Игрок", defaultCount: 4 }],
  },
  {
    name: "Езда на велосипеде",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 90,
    equipment: ["Исправный велосипед", "Шлем"],
    roles: [{ code: "cyclist", name: "Велосипедист", defaultCount: 30 }],
  },
  {
    name: "Зарядка",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 30,
    equipment: [
      "Удобная одежда",
      "Спортивная обувь",
      "Коврик при необходимости",
    ],
    roles: [{ code: "participant", name: "Участник", defaultCount: 30 }],
  },
  {
    name: "Йога",
    format: "coached_session",
    min: 1,
    max: 20,
    minutes: 60,
    equipment: ["Удобная одежда", "Коврик (если не предоставляет организатор)"],
    roles: [{ code: "participant", name: "Участник", defaultCount: 20 }],
  },
  {
    name: "Петанк",
    format: "open_group",
    min: 2,
    max: 12,
    minutes: 90,
    equipment: [],
    roles: [{ code: "player", name: "Игрок", defaultCount: 12 }],
  },
  {
    name: "Пилатес",
    format: "coached_session",
    min: 1,
    max: 20,
    minutes: 60,
    equipment: ["Удобная одежда", "Коврик (если не предоставляет организатор)"],
    roles: [{ code: "participant", name: "Участник", defaultCount: 20 }],
  },
  {
    name: "Пробежки",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 60,
    equipment: ["Беговая обувь", "Одежда по погоде"],
    roles: [{ code: "runner", name: "Бегун", defaultCount: 30 }],
  },
  {
    name: "Спидкубинг",
    format: "open_group",
    min: 2,
    max: 40,
    minutes: 90,
    equipment: ["Головоломка"],
    roles: [{ code: "participant", name: "Участник", defaultCount: 40 }],
  },
  {
    name: "Шахматы",
    format: "open_group",
    min: 2,
    max: 50,
    minutes: 120,
    equipment: [],
    roles: [{ code: "participant", name: "Участник", defaultCount: 50 }],
  },
  {
    name: "Футбол",
    format: "player_game",
    min: 14,
    max: 14,
    teams: 2,
    size: 7,
    minutes: 90,
    equipment: ["Обувь под покрытие площадки", "Щитки"],
    roles: [
      { code: "field_player", name: "Полевой игрок", defaultCount: 6 },
      { code: "goalkeeper", name: "Вратарь", defaultCount: 1 },
    ],
  },
];

/** Обновляет набор игроков в 12 системных шаблонах, сохраняя существующие мероприятия. */
export class PopularSportDefaults1792482014650 implements MigrationInterface {
  name = "PopularSportDefaults1792482014650";

  /** Заменяет согласованные дефолты; повышает версию только изменившихся шаблонов. */
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      `UPDATE sports AS s
       SET default_format = d.format,
           default_registration_mode = 'free',
           default_min_participants = d.min,
           default_max_participants = d.max,
           default_team_count = d.teams,
           default_team_size = d.size,
           default_level_min = d."levelMin",
           default_level_max = NULL,
           default_min_age = NULL,
           default_max_age = NULL,
           default_duration_minutes = d.minutes,
           default_conditions = NULL,
           equipment = d.equipment,
           roles = d.roles,
           beginner_friendly_default = true,
           allow_late_join_default = false,
           default_location_type = 'offline',
           locked_fields = '["format","locationType"]'::jsonb,
           version = s.version + 1
       FROM jsonb_to_recordset($1::jsonb) AS d(
         key text, format text, min int, max int, teams int, size int,
         "levelMin" text, minutes int, equipment jsonb, roles jsonb
       )
       WHERE s.normalized_name = d.key AND s.is_system AND s.is_admin_defined
         AND ROW(
           s.default_format, s.default_registration_mode,
           s.default_min_participants, s.default_max_participants,
           s.default_team_count, s.default_team_size,
           s.default_level_min, s.default_level_max,
           s.default_min_age, s.default_max_age,
           s.default_duration_minutes, s.default_conditions,
           s.equipment, s.roles, s.beginner_friendly_default,
           s.allow_late_join_default, s.default_location_type, s.locked_fields
         ) IS DISTINCT FROM ROW(
           d.format, 'free'::text, d.min, d.max, d.teams, d.size,
           d."levelMin", NULL::text, NULL::int, NULL::int,
           d.minutes, NULL::text, d.equipment, d.roles, true, false,
           'offline'::text, '["format","locationType"]'::jsonb
         )`,
      [
        JSON.stringify(
          defaults.map(({ name, ...values }) => ({
            key: name.toLowerCase().replace(/ё/g, "е"),
            ...values,
          })),
        ),
      ],
    );
  }

  /** Запрещает откат без снимка прежних настроек, чтобы не затереть правки администратора. */
  async down(_runner: QueryRunner): Promise<void> {
    throw new Error(
      "PopularSportDefaults is a forward-only data migration; restore reviewed previous defaults with a new migration",
    );
  }
}
