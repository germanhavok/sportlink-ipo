import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { QueryRunner } from "typeorm";
import { verifyPassword } from "../auth/crypto";
import { normalizeSportName } from "../sports/sport-name";
import { SYSTEM_SPORTS } from "./1760860800000-AuthRegistration";
import { SportsAdminDefined1762000100000 } from "./1762000100000-SportsAdminDefined";
import { EventsCore1762000200000 } from "./1762000200000-EventsCore";
import { EventsTemplateFields1762000900000 } from "./1762000900000-EventsTemplateFields";
import {
  DEMO_ORGANIZER_LOGIN,
  DEMO_ORGANIZER_NAME,
  DEMO_ORGANIZER_PASSWORD_HASH,
  DemoEvents1762001200000,
} from "./1762001200000-DemoEvents";
import {
  DEMO_EVENTS,
  DEMO_EVENTS_SHA256,
  DemoEventRow,
} from "./data/demo-events";
import { MIGRATIONS } from "./index";

type Query = { sql: string; parameters?: unknown[] };

/**
 * Запоминает запросы без подключения к БД. Ответы: SELECT аккаунта — `account`,
 * проверка видов спорта — ключи `missingSports`, остальное — пустой массив.
 */
function recordingRunner(
  options: {
    account?: { id: number; role: string; password_hash: string } | null;
    missingSports?: string[];
  } = {},
) {
  const account =
    options.account === undefined
      ? { id: 77, role: "user", password_hash: DEMO_ORGANIZER_PASSWORD_HASH }
      : options.account;
  const queries: Query[] = [];
  const runner = {
    query: async (sql: string, parameters?: unknown[]) => {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, parameters });
      if (normalized.startsWith("SELECT id, role, password_hash FROM users")) {
        return account ? [account] : [];
      }
      if (normalized.startsWith("SELECT key FROM unnest")) {
        return (options.missingSports ?? []).map((name) => ({
          key: normalizeSportName(name),
        }));
      }
      return [];
    },
  } as unknown as QueryRunner;
  return { runner, queries };
}

const LEVELS = ["beginner", "intermediate", "advanced"];
const MOSCOW_LOCAL = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

/** Нарушения CHECK-ограничений `events` (Activities, EventsCore, EventsTemplateFields) для строки набора. */
function constraintViolations(row: DemoEventRow): string[] {
  const issues: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) issues.push(message);
  };
  const { format, min_participants: min, max_participants: max } = row;
  check(
    row.title.trim().length >= 1 && row.title.trim().length <= 160,
    "title",
  );
  check(
    row.description.trim().length >= 1 &&
      row.description.trim().length <= 10000,
    "description",
  );
  check(
    row.location.trim().length >= 1 && row.location.trim().length <= 500,
    "location",
  );
  check(row.conditions.trim().length <= 5000, "conditions");
  check(
    MOSCOW_LOCAL.test(row.starts_at) && MOSCOW_LOCAL.test(row.ends_at),
    "даты",
  );
  check(row.ends_at > row.starts_at, "ends_at > starts_at");
  check(
    row.latitude >= -90 &&
      row.latitude <= 90 &&
      row.longitude >= -180 &&
      row.longitude <= 180,
    "координаты",
  );
  check(
    LEVELS.indexOf(row.level_min) <= LEVELS.indexOf(row.level_max),
    "level_min ≤ level_max",
  );
  check(
    row.min_age === null || row.max_age === null || row.min_age <= row.max_age,
    "возраст",
  );
  check(
    format !== "player_game" || (min !== null && max !== null),
    "player_game: состав",
  );
  check(
    format !== "head_to_head" ||
      (min !== null && max !== null && min >= 2 && max <= 4 && min <= max),
    "head_to_head: 2..4",
  );
  check(
    format !== "coached_session" || (max !== null && row.host_name !== null),
    "coached_session: тренер и лимит",
  );
  check(
    format !== "team" ||
      (row.registration_mode === "application" && min === null && max === null),
    "team: по заявке и без лимита",
  );
  check(
    row.team_count === null || ["player_game", "team"].includes(format),
    "team_count только для командных",
  );
  check(
    (row.team_count === null) === (row.team_size === null),
    "team_count и team_size вместе",
  );
  check(
    row.team_count === null || (row.team_count >= 1 && row.team_count <= 20),
    "team_count 1..20",
  );
  check(
    row.team_size === null || (row.team_size >= 1 && row.team_size <= 100),
    "team_size 1..100",
  );
  return issues;
}

describe("миграция DemoEvents", () => {
  it("набор совпадает с выгрузкой generate-sql.mjs: 2208 строк и тот же SHA256", () => {
    assert.equal(DEMO_EVENTS.length, 2208);
    const payload =
      "[\n" + DEMO_EVENTS.map((row) => JSON.stringify(row)).join(",\n") + "\n]";
    assert.equal(
      createHash("sha256").update(payload).digest("hex"),
      DEMO_EVENTS_SHA256,
    );
  });

  it("каждая строка проходит CHECK-ограничения events, виды спорта — из справочника, ключи уникальны", () => {
    const sports = new Set<string>(SYSTEM_SPORTS);
    const keys = new Set<string>();
    for (const row of DEMO_EVENTS) {
      assert.deepEqual(constraintViolations(row), [], row.title);
      assert.ok(sports.has(row.sport), row.sport);
      assert.equal(row.status, "published");
      keys.add(`${row.sport}|${row.title}|${row.starts_at}`);
    }
    assert.equal(keys.size, DEMO_EVENTS.length);
  });

  it("регистрируется один раз после миграций справочника и полей мероприятий", () => {
    const index = MIGRATIONS.indexOf(DemoEvents1762001200000);
    assert.equal(
      MIGRATIONS.filter((migration) => migration === DemoEvents1762001200000)
        .length,
      1,
    );
    for (const dependency of [
      SportsAdminDefined1762000100000,
      EventsCore1762000200000,
      EventsTemplateFields1762000900000,
    ]) {
      const dependencyIndex = MIGRATIONS.indexOf(dependency);
      assert.ok(
        dependencyIndex >= 0 && dependencyIndex < index,
        dependency.name,
      );
    }
  });

  it("регистрируется после ранних схем и до обновления каталога", () => {
    const timestamp = (migration: { name: string }) =>
      Number(/(\d{13})$/.exec(migration.name)?.[1]);
    const demoIndex = MIGRATIONS.indexOf(DemoEvents1762001200000);
    const demoTimestamp = timestamp(DemoEvents1762001200000);
    assert.ok(demoIndex >= 0);
    MIGRATIONS.forEach((migration, index) => {
      assert.ok(Number.isFinite(timestamp(migration)), migration.name);
      if (timestamp(migration) < demoTimestamp)
        assert.ok(index < demoIndex, migration.name);
    });
    assert.ok(demoIndex < MIGRATIONS.length - 1);
  });

  it("под служебным организатором нельзя войти", async () => {
    assert.equal(await verifyPassword("", DEMO_ORGANIZER_PASSWORD_HASH), false);
    assert.equal(
      await verifyPassword(
        DEMO_ORGANIZER_PASSWORD_HASH,
        DEMO_ORGANIZER_PASSWORD_HASH,
      ),
      false,
    );
  });

  it("up: создаёт организатора идемпотентно и вставляет набор от его имени без дублей", async () => {
    const { runner, queries } = recordingRunner();
    await new DemoEvents1762001200000().up(runner);

    const [createUser, selectUser, sports, insert] = queries;
    assert.equal(queries.length, 4);
    assert.match(
      createUser.sql,
      /^INSERT INTO users .* ON CONFLICT \(login\) DO NOTHING$/,
    );
    assert.deepEqual(createUser.parameters, [
      DEMO_ORGANIZER_LOGIN,
      DEMO_ORGANIZER_NAME,
      DEMO_ORGANIZER_PASSWORD_HASH,
    ]);
    assert.match(createUser.sql, /'user'/);
    assert.deepEqual(selectUser.parameters, [DEMO_ORGANIZER_LOGIN]);

    const keys = sports.parameters?.[0] as string[];
    assert.deepEqual(
      keys,
      [
        ...new Set(DEMO_EVENTS.map((row) => normalizeSportName(row.sport))),
      ].sort(),
    );
    assert.ok(keys.includes("настольный теннис"));
    assert.match(sports.sql, /is_admin_defined/);

    assert.match(insert.sql, /INSERT INTO events/);
    assert.match(
      insert.sql,
      /WHERE NOT EXISTS \( SELECT 1 FROM events existing/,
    );
    assert.match(insert.sql, /AT TIME ZONE 'Europe\/Moscow'/);
    assert.match(
      insert.sql,
      /INSERT INTO event_teams .*WHERE e\.format = 'player_game'$/,
    );
    assert.doesNotMatch(insert.sql, /\b(UPDATE|DELETE|DROP|TRUNCATE)\b/);
    const [payload, organizerId] = insert.parameters as [string, number];
    assert.equal(organizerId, 77);
    assert.deepEqual(
      JSON.parse(payload),
      DEMO_EVENTS.map((row) => ({
        ...row,
        sport_key: normalizeSportName(row.sport),
      })),
    );
    assert.match(insert.sql, /s\.normalized_name = e\.sport_key/);
    assert.doesNotMatch(insert.sql, /lower\(/);
  });

  it("up: логин занят чужим аккаунтом — ошибка, мероприятия не вставляются", async () => {
    for (const account of [
      { id: 5, role: "user", password_hash: "scrypt$salt$hash" },
      { id: 5, role: "admin", password_hash: DEMO_ORGANIZER_PASSWORD_HASH },
      null,
    ]) {
      const { runner, queries } = recordingRunner({ account });
      await assert.rejects(
        new DemoEvents1762001200000().up(runner),
        /занят другим аккаунтом/,
      );
      assert.ok(!queries.some(({ sql }) => sql.includes("INSERT INTO events")));
    }
  });

  it("up: нет официального вида спорта — ошибка со списком, мероприятия не вставляются", async () => {
    const { runner, queries } = recordingRunner({
      missingSports: ["Хоккей", "Киберспорт"],
    });
    await assert.rejects(
      new DemoEvents1762001200000().up(runner),
      /Нет официального вида спорта: Киберспорт, Хоккей/,
    );
    assert.ok(!queries.some(({ sql }) => sql.includes("INSERT INTO events")));
  });

  it("down: удаляет только мероприятия набора служебного организатора, затем аккаунт без мероприятий", async () => {
    const { runner, queries } = recordingRunner();
    await new DemoEvents1762001200000().down(runner);

    assert.deepEqual(
      queries.map(({ sql }) => sql.match(/^DELETE FROM (\w+)/)?.[1]),
      ["event_participations", "event_bans", "events", "users"],
    );
    for (const { sql, parameters } of queries.slice(0, 3)) {
      assert.match(sql, /u\.login = \$2 AND u\.password_hash = \$3/);
      assert.match(sql, /ev\.title = e\.title/);
      const [targets, login, marker] = parameters as [string, string, string];
      assert.equal(login, DEMO_ORGANIZER_LOGIN);
      assert.equal(marker, DEMO_ORGANIZER_PASSWORD_HASH);
      assert.deepEqual(
        JSON.parse(targets),
        DEMO_EVENTS.map(({ sport, title, starts_at }) => ({
          sport_key: normalizeSportName(sport),
          title,
          starts_at,
        })),
      );
    }
    const removeUser = queries[3];
    assert.match(removeUser.sql, /password_hash = \$2/);
    assert.match(
      removeUser.sql,
      /NOT EXISTS \(SELECT 1 FROM events ev WHERE ev\.organizer_user_id = u\.id\)/,
    );
    assert.deepEqual(removeUser.parameters, [
      DEMO_ORGANIZER_LOGIN,
      DEMO_ORGANIZER_PASSWORD_HASH,
    ]);
  });
});
