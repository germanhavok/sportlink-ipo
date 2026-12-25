import { MigrationInterface, QueryRunner } from "typeorm";

interface SeedTemplate {
  name: string;
  format: string;
  mode?: string;
  min: number;
  max: number;
  teams?: number;
  size?: number;
  levelMin?: string;
  levelMax?: string;
  minAge?: number;
  minutes: number;
  equipment: string[];
  roles?: { code: string; name: string; defaultCount: number }[];
  beginner?: boolean;
  late?: boolean;
  online?: boolean;
  locked?: string[];
}

/** Сохраняет исходные 20 названий, включая киберспорт; добавляет бокс и программирование. */
export const SPORT_TEMPLATE_SEEDS: readonly SeedTemplate[] = [
  {
    name: "Футбол",
    format: "player_game",
    min: 10,
    max: 14,
    teams: 2,
    size: 7,
    levelMin: "intermediate",
    levelMax: "advanced",
    minutes: 90,
    equipment: ["Бутсы", "Спортивная форма"],
    roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    beginner: false,
  },
  {
    name: "Баскетбол",
    format: "player_game",
    min: 6,
    max: 10,
    teams: 2,
    size: 5,
    minutes: 60,
    equipment: ["Кроссовки", "Спортивная форма"],
  },
  {
    name: "Волейбол",
    format: "player_game",
    min: 8,
    max: 12,
    teams: 2,
    size: 6,
    minutes: 90,
    equipment: ["Кроссовки", "Спортивная форма"],
  },
  {
    name: "Хоккей",
    format: "player_game",
    min: 10,
    max: 12,
    teams: 2,
    size: 6,
    minutes: 60,
    equipment: ["Коньки", "Клюшка", "Защитная экипировка"],
    roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    beginner: false,
  },
  {
    name: "Теннис",
    format: "head_to_head",
    min: 2,
    max: 4,
    levelMin: "beginner",
    levelMax: "advanced",
    minutes: 60,
    equipment: ["Ракетка", "Кроссовки"],
  },
  {
    name: "Настольный теннис",
    format: "head_to_head",
    min: 2,
    max: 4,
    levelMin: "beginner",
    levelMax: "advanced",
    minutes: 60,
    equipment: ["Ракетка", "Сменная обувь"],
  },
  {
    name: "Бадминтон",
    format: "head_to_head",
    min: 2,
    max: 4,
    levelMin: "beginner",
    levelMax: "advanced",
    minutes: 60,
    equipment: ["Ракетка", "Кроссовки"],
  },
  {
    name: "Шахматы",
    format: "head_to_head",
    min: 2,
    max: 2,
    levelMin: "intermediate",
    levelMax: "advanced",
    minutes: 60,
    equipment: ["Шахматы"],
    beginner: false,
  },
  {
    name: "Бег",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 60,
    equipment: ["Беговые кроссовки", "Вода"],
  },
  {
    name: "Велоспорт",
    format: "open_group",
    min: 2,
    max: 20,
    minutes: 120,
    equipment: ["Велосипед", "Шлем", "Вода"],
  },
  {
    name: "Плавание",
    format: "open_group",
    min: 2,
    max: 12,
    minutes: 60,
    equipment: ["Купальный костюм", "Шапочка", "Очки"],
  },
  {
    name: "Йога",
    format: "coached_session",
    mode: "application",
    min: 2,
    max: 20,
    minutes: 60,
    equipment: ["Коврик", "Удобная одежда"],
    late: true,
  },
  {
    name: "Фитнес",
    format: "coached_session",
    mode: "application",
    min: 2,
    max: 20,
    minutes: 60,
    equipment: ["Кроссовки", "Полотенце", "Вода"],
    late: true,
  },
  {
    name: "Зарядка",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 30,
    equipment: ["Удобная одежда"],
    late: true,
  },
  {
    name: "Скандинавская ходьба",
    format: "open_group",
    min: 2,
    max: 20,
    minutes: 60,
    equipment: ["Палки для ходьбы", "Удобная обувь"],
  },
  {
    name: "Лыжи",
    format: "open_group",
    min: 2,
    max: 20,
    minutes: 90,
    equipment: ["Лыжи", "Палки", "Тёплая одежда"],
  },
  {
    name: "Скалолазание",
    format: "coached_session",
    mode: "application",
    min: 2,
    max: 8,
    minutes: 90,
    equipment: ["Скальные туфли", "Страховочная система"],
  },
  {
    name: "Единоборства",
    format: "coached_session",
    mode: "application",
    min: 2,
    max: 16,
    minutes: 90,
    equipment: ["Спортивная форма", "Защита"],
    minAge: 16,
    locked: ["minAge"],
  },
  {
    name: "Танцы",
    format: "coached_session",
    mode: "application",
    min: 2,
    max: 20,
    minutes: 60,
    equipment: ["Сменная обувь", "Удобная одежда"],
    late: true,
  },
  {
    name: "Киберспорт",
    format: "team",
    mode: "application",
    min: 2,
    max: 10,
    teams: 2,
    size: 5,
    minutes: 120,
    equipment: ["Компьютер", "Гарнитура"],
    online: true,
    locked: ["locationType"],
  },
  {
    name: "Бокс",
    format: "coached_session",
    mode: "application",
    min: 2,
    max: 12,
    minutes: 90,
    equipment: ["Боксёрские перчатки", "Бинты", "Капа"],
    minAge: 16,
    locked: ["minAge"],
  },
  {
    name: "Спортивное программирование",
    format: "open_group",
    min: 2,
    max: 30,
    minutes: 120,
    equipment: ["Компьютер", "Интернет"],
    online: true,
    locked: ["locationType"],
  },
];

const TEMPLATE_COLUMNS = [
  "default_registration_mode",
  "default_min_participants",
  "default_max_participants",
  "default_team_count",
  "default_team_size",
  "default_level_min",
  "default_level_max",
  "default_min_age",
  "default_max_age",
  "default_duration_minutes",
  "default_conditions",
  "equipment",
  "roles",
  "beginner_friendly_default",
  "allow_late_join_default",
  "default_location_type",
  "locked_fields",
];

/** Добавляет шаблоны без переноса мероприятий и без перезаписи настроек администратора. */
export class SportTemplates1762000500000 implements MigrationInterface {
  name = "SportTemplates1762000500000";

  /** Создаёт колонки и CHECK-и; заполняет только нетронутые официальные виды. */
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`ALTER TABLE sports
      ADD COLUMN default_registration_mode text,
      ADD COLUMN default_min_participants int,
      ADD COLUMN default_max_participants int,
      ADD COLUMN default_team_count int,
      ADD COLUMN default_team_size int,
      ADD COLUMN default_level_min text,
      ADD COLUMN default_level_max text,
      ADD COLUMN default_min_age int,
      ADD COLUMN default_max_age int,
      ADD COLUMN default_duration_minutes int,
      ADD COLUMN default_conditions text,
      ADD COLUMN equipment jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN roles jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN beginner_friendly_default boolean DEFAULT true,
      ADD COLUMN allow_late_join_default boolean DEFAULT false,
      ADD COLUMN default_location_type text DEFAULT 'offline',
      ADD COLUMN locked_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD CONSTRAINT sports_template_registration_check CHECK (default_registration_mode IN ('free', 'application')),
      ADD CONSTRAINT sports_template_participants_check CHECK ((default_min_participants IS NULL OR default_min_participants > 0) AND (default_max_participants IS NULL OR default_max_participants > 0) AND (default_min_participants IS NULL OR default_max_participants IS NULL OR default_min_participants <= default_max_participants)),
      ADD CONSTRAINT sports_template_teams_check CHECK (default_team_count BETWEEN 1 AND 20 AND default_team_size BETWEEN 1 AND 100),
      ADD CONSTRAINT sports_template_levels_check CHECK ((default_level_min IS NULL OR default_level_min IN ('beginner', 'intermediate', 'advanced')) AND (default_level_max IS NULL OR default_level_max IN ('beginner', 'intermediate', 'advanced')) AND (default_level_min IS NULL OR default_level_max IS NULL OR array_position(ARRAY['beginner','intermediate','advanced'], default_level_min) <= array_position(ARRAY['beginner','intermediate','advanced'], default_level_max))),
      ADD CONSTRAINT sports_template_ages_check CHECK ((default_min_age IS NULL OR default_min_age BETWEEN 0 AND 120) AND (default_max_age IS NULL OR default_max_age BETWEEN 0 AND 120) AND (default_min_age IS NULL OR default_max_age IS NULL OR default_min_age <= default_max_age)),
      ADD CONSTRAINT sports_template_duration_check CHECK (default_duration_minutes BETWEEN 1 AND 1440),
      ADD CONSTRAINT sports_template_conditions_check CHECK (char_length(default_conditions) <= 5000),
      ADD CONSTRAINT sports_template_location_check CHECK (default_location_type IN ('offline','online')),
      ADD CONSTRAINT sports_template_arrays_check CHECK (jsonb_typeof(equipment) = 'array' AND jsonb_array_length(equipment) <= 20 AND jsonb_typeof(roles) = 'array' AND jsonb_array_length(roles) <= 10 AND jsonb_typeof(locked_fields) = 'array' AND jsonb_array_length(locked_fields) <= 11 AND locked_fields <@ '["format","registrationMode","locationType","minAge","maxAge","levelMin","levelMax","allowLateJoin","teamCount","teamSize","roles"]'::jsonb)`);
    await runner.query(
      `UPDATE sports SET beginner_friendly_default = NULL, allow_late_join_default = NULL, default_location_type = NULL WHERE NOT is_admin_defined`,
    );
    for (const seed of SPORT_TEMPLATE_SEEDS) {
      const normalized = seed.name.toLowerCase().replace(/ё/g, "е");
      await runner.query(
        `INSERT INTO sports (name, normalized_name, is_system, is_admin_defined) VALUES ($1, $2, true, true) ON CONFLICT (normalized_name) DO NOTHING`,
        [seed.name, normalized],
      );
      const values = [
        seed.mode ?? "free",
        seed.min,
        seed.max,
        seed.teams ?? null,
        seed.size ?? null,
        seed.levelMin ?? null,
        seed.levelMax ?? null,
        seed.minAge ?? null,
        null,
        seed.minutes,
        "Только бесплатные встречи. Возьмите необходимое снаряжение.",
        JSON.stringify(seed.equipment),
        JSON.stringify(seed.roles ?? []),
        seed.beginner ?? true,
        seed.late ?? false,
        seed.online ? "online" : "offline",
        JSON.stringify(seed.locked ?? []),
      ];
      await runner.query(
        `UPDATE sports SET ${TEMPLATE_COLUMNS.map((name, i) => `${name} = $${i + 1}`).join(", ")}, default_format = $18
        WHERE normalized_name = $19 AND is_admin_defined AND version = 1 AND default_format = 'open_group'
        AND ${TEMPLATE_COLUMNS.slice(0, 11)
          .map((name) => `${name} IS NULL`)
          .join(" AND ")}
        AND equipment = '[]'::jsonb AND roles = '[]'::jsonb AND locked_fields = '[]'::jsonb
        AND beginner_friendly_default = true AND allow_late_join_default = false AND default_location_type = 'offline'`,
        [...values, seed.format, normalized],
      );
    }
  }

  /** Удаляет только добавленные колонки и ограничения, сохраняя виды спорта и связи. */
  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      `ALTER TABLE sports ${TEMPLATE_COLUMNS.map((name) => `DROP COLUMN ${name}`).join(", ")}`,
    );
  }
}
