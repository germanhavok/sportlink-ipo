import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryRunner } from "typeorm";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { CreateEventDto } from "../events/dto/event-input.dto";
import { ActivityFormat, RegistrationMode } from "../events/activity-format";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { ParticipationsService } from "../participations/participations.service";
import { SkillLevel } from "../profiles/profile-enums";
import { Sport } from "../sports/sport.entity";
import {
  LocationType,
  SportTemplate,
  SportTemplateField,
} from "../sports/sport-template";
import { createTestContext } from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import { PopularSportDefaults1792482014650 } from "./1792482014650-PopularSportDefaults";
import { MIGRATIONS } from "./index";

interface Defaults {
  key: string;
  format: ActivityFormat;
  min: number;
  max: number;
  teams?: number;
  size?: number;
  levelMin?: SkillLevel;
  minutes: number;
  equipment: string[];
  roles: SportTemplate["roles"];
}

async function captureDefaults() {
  const calls: { sql: string; parameters: unknown[] }[] = [];
  const runner = {
    query: async (sql: string, parameters: unknown[]) => {
      calls.push({ sql, parameters });
    },
  } as unknown as QueryRunner;
  await new PopularSportDefaults1792482014650().up(runner);
  assert.equal(calls.length, 1);
  return {
    sql: calls[0].sql,
    defaults: JSON.parse(calls[0].parameters[0] as string) as Defaults[],
  };
}

function asSport(row: Defaults, id: number): Sport {
  return Object.assign(new Sport(), {
    id,
    name: row.key,
    normalizedName: row.key,
    isSystem: true,
    isAdminDefined: true,
    isPopular: row.key !== "футбол",
    defaultFormat: row.format,
    version: 2,
    template: Object.assign(new SportTemplate(), {
      registrationMode: RegistrationMode.Free,
      minParticipants: row.min,
      maxParticipants: row.max,
      teamCount: row.teams ?? null,
      teamSize: row.size ?? null,
      levelMin: row.levelMin ?? null,
      durationMinutes: row.minutes,
      equipment: row.equipment,
      roles: row.roles,
      lockedFields: [
        SportTemplateField.Format,
        SportTemplateField.LocationType,
      ],
    }),
  });
}

test("обновляет только 12 согласованных системных шаблонов без изменения мероприятий", async () => {
  const { sql, defaults } = await captureDefaults();
  assert.ok(MIGRATIONS.includes(PopularSportDefaults1792482014650));
  assert.equal(MIGRATIONS.at(-1), PopularSportDefaults1792482014650);
  assert.match(
    sql,
    /s\.normalized_name = d\.key AND s\.is_system AND s\.is_admin_defined/,
  );
  assert.match(sql, /IS DISTINCT FROM ROW/);
  assert.match(sql, /version = s\.version \+ 1/);
  assert.match(sql, /default_conditions = NULL/);
  assert.match(sql, /default_min_age = NULL/);
  assert.match(sql, /default_max_age = NULL/);
  assert.doesNotMatch(sql, /\b(?:events|event_role_slots|event_teams)\b/);
  assert.doesNotMatch(sql, /\b(?:INSERT|DELETE|ALTER|DROP|CREATE)\b/i);
  assert.doesNotMatch(sql, /SET\s+(?:id|name|normalized_name|is_popular)\s*=/);
  assert.deepEqual(
    defaults.map((row) => [row.key, row.format, row.min, row.max, row.minutes]),
    [
      ["бег", "open_group", 2, 30, 60],
      ["воркаут", "open_group", 2, 20, 60],
      ["дартс", "head_to_head", 2, 4, 60],
      ["езда на велосипеде", "open_group", 2, 30, 90],
      ["зарядка", "open_group", 2, 30, 30],
      ["йога", "coached_session", 1, 20, 60],
      ["петанк", "open_group", 2, 12, 90],
      ["пилатес", "coached_session", 1, 20, 60],
      ["пробежки", "open_group", 2, 30, 60],
      ["спидкубинг", "open_group", 2, 40, 90],
      ["шахматы", "open_group", 2, 50, 120],
      ["футбол", "player_game", 14, 14, 90],
    ],
  );
});

test("все новые дефолты позволяют создать встречу с согласованными квотами", async () => {
  const { defaults } = await captureDefaults();
  const ctx = createTestContext();
  const sports = defaults.map((row, index) => asSport(row, 100 + index));
  ctx.persistence.store.state.sports.push(...sports);
  const user = await ctx.persistence.users.create({
    login: "popular-defaults",
    name: "Организатор",
    passwordHash: "test",
    role: UserRole.User,
  });
  const actor: AuthenticatedUser = {
    id: user.id,
    role: user.role,
    sessionId: "test",
  };
  for (const [index, row] of defaults.entries()) {
    const input: CreateEventDto = {
      sportId: sports[index].id,
      title: row.key,
      description: "Совместное занятие",
      conditions: "Условия участия уточняет организатор",
      location: "Спортивная площадка",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: "2026-10-20T12:00:00Z",
      hostName:
        row.format === ActivityFormat.CoachedSession ? "Инструктор" : undefined,
    };
    const event = await ctx.events.create(input, actor);
    assert.equal(event.format, row.format, row.key);
    assert.equal(event.minParticipants, row.min, row.key);
    assert.equal(event.maxParticipants, row.max, row.key);
    assert.equal(event.registrationMode, RegistrationMode.Free, row.key);
    assert.equal(event.locationType, LocationType.Offline, row.key);
    assert.equal(event.beginnerFriendly, true, row.key);
    assert.equal(event.allowLateJoin, false, row.key);
    assert.equal(event.minAge, null, row.key);
    assert.equal(event.maxAge, null, row.key);
    assert.equal(event.levelMin, row.levelMin ?? null, row.key);
    assert.equal(event.levelMax, null, row.key);
    assert.equal(event.teams.length, row.teams ?? 0, row.key);
    assert.equal(
      event.roleSlots.reduce((count, role) => count + role.capacity, 0),
      row.max,
      row.key,
    );
    assert.deepEqual(event.equipment, row.equipment, row.key);
    for (const team of event.teams) {
      assert.equal(team.capacity, row.size);
      assert.equal(
        event.roleSlots
          .filter((slot) => slot.teamId === team.id)
          .reduce((count, slot) => count + slot.capacity, 0),
        row.size,
      );
    }
  }
});

test("общий сбор по шахматам принимает 50 игроков и закрывает запись на 51-м", async () => {
  const { defaults } = await captureDefaults();
  const chess = asSport(
    defaults.find((row) => row.key === "шахматы")!,
    100,
  );
  const ctx = createTestContext();
  ctx.persistence.store.state.sports.push(chess);
  const registrations = new ParticipationsService(
    ctx.persistence.transactions,
    ctx.persistence.participations,
    ctx.persistence.events,
    ctx.persistence.users,
    ctx.clock,
    { notify: async () => undefined },
    ctx.persistence.feedback,
  );
  const users = [];
  for (let index = 0; index < 52; index++) {
    const user = await ctx.persistence.users.create({
      login: `chess-defaults-${index}`,
      name: `Игрок ${index}`,
      passwordHash: "test",
      role: UserRole.User,
    });
    users.push({ id: user.id, role: user.role, sessionId: "test" });
  }
  const event = await ctx.events.create(
    {
      sportId: chess.id,
      title: "Шахматный сбор",
      description: "Регистрация игроков",
      conditions: "Комплекты предоставляет организатор",
      location: "Клуб",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: "2026-10-20T12:00:00Z",
      waitlistEnabled: false,
    },
    users[0],
  );
  const place = { roleSlotId: event.roleSlots[0].id };
  for (const actor of users.slice(1, 51)) {
    const participation = await registrations.join(event.id, place, actor);
    assert.equal(participation.status, ParticipationStatus.Confirmed);
  }
  await assert.rejects(
    registrations.join(event.id, place, users[51]),
    /Мест нет/,
  );
});

test("запрещает недостоверный автоматический откат админских настроек", async () => {
  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => queries.push(sql),
  } as unknown as QueryRunner;
  await assert.rejects(
    new PopularSportDefaults1792482014650().down(runner),
    /forward-only data migration/,
  );
  assert.deepEqual(queries, []);
});
