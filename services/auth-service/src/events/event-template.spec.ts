import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { createTestContext } from "../testing/fixtures";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { SkillLevel } from "../profiles/profile-enums";
import { SportTemplate, SportTemplateField } from "../sports/sport-template";
import { UserRole } from "../users/user-role.enum";
import { ActivityFormat } from "./activity-format";
import { EventSort, LocationType } from "./events.types";
import { CreateEventDto } from "./dto/event-input.dto";
import { ParticipationStatus } from "../participations/participation-status.enum";

const input = (changes: Partial<CreateEventDto> = {}): CreateEventDto => ({
  sportId: 1,
  title: "Футбол",
  description: "Игра",
  startsAt: "2026-10-20T12:00:00Z",
  location: "Поле",
  latitude: 55.75,
  longitude: 37.61,
  ...changes,
});
const status = (code: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === code;

describe("B3: снимок шаблона, квоты, повтор и фильтры", () => {
  let ctx: ReturnType<typeof createTestContext>;
  let actor: AuthenticatedUser;
  beforeEach(async () => {
    ctx = createTestContext();
    const user = await ctx.persistence.users.create({
      login: "b3",
      name: "Автор",
      passwordHash: "test",
      role: UserRole.User,
    });
    actor = { id: user.id, role: user.role, sessionId: "test" };
  });
  async function football() {
    await ctx.persistence.sports.updateVersioned(1, 1, {
      defaultFormat: ActivityFormat.PlayerGame,
      template: Object.assign(new SportTemplate(), {
        minParticipants: 2,
        maxParticipants: 14,
        teamCount: 2,
        teamSize: 7,
        levelMin: SkillLevel.Intermediate,
        levelMax: SkillLevel.Advanced,
        equipment: ["Бутсы"],
        roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 2 }],
        durationMinutes: 90,
        lockedFields: [SportTemplateField.MinAge, SportTemplateField.Roles],
        minAge: 16,
      }),
    });
  }
  it("копирует шаблон, создаёт стороны и квоты на каждую сторону, не следует правкам справочника", async () => {
    await football();
    const e = await ctx.events.create(input(), actor);
    assert.equal(e.teamSize, 7);
    assert.equal(e.teams.length, 2);
    assert.deepEqual(
      e.teams.map((t) => [t.name, t.capacity, t.taken]),
      [
        ["Команда 1", 7, 0],
        ["Команда 2", 7, 0],
      ],
    );
    assert.deepEqual(
      e.roleSlots.map((r) => [r.code, r.capacity, r.taken]),
      [
        ["goalkeeper", 2, 0],
        ["goalkeeper", 2, 0],
      ],
    );
    assert.equal(e.endsAt, "2026-10-20T13:30:00.000Z");
    assert.equal(e.levelMin, SkillLevel.Intermediate);
    await ctx.persistence.sports.updateVersioned(1, 2, {
      template: { equipment: ["Вода"], minAge: 18, roles: [] },
    });
    const changed = await ctx.events.update(e.id, actor, 1, {
      title: "Новая игра",
    });
    assert.deepEqual(changed.equipment, ["Бутсы"]);
    assert.equal(changed.minAge, 16);
    assert.deepEqual(changed.roleSlots, e.roleSlots);
    await assert.rejects(
      ctx.events.update(e.id, actor, 2, { minAge: 18 }),
      status(400),
    );
    await ctx.events.update(e.id, actor, 2, { minAge: 16 });
  });
  it("пересоздаёт стороны и квоты при смене состава до первых подтверждений", async () => {
    await football();
    const event = await ctx.events.create(input(), actor);
    const changed = await ctx.events.update(event.id, actor, 1, {
      teamCount: 3,
      teamSize: 5,
    });
    assert.equal(changed.teams.length, 3);
    assert.equal(changed.roleSlots.length, 3);
    assert.ok(changed.teams.every((t) => t.capacity === 5));
    assert.ok(
      changed.roleSlots.every((s) =>
        changed.teams.some((t) => t.id === s.teamId),
      ),
    );
    assert.ok(
      changed.teams.every((t) => !event.teams.some((old) => old.id === t.id)),
    );
  });

  it("закреплённые поля проверяются до записи, включая роли и null", async () => {
    await football();
    await assert.rejects(
      ctx.events.create(input({ minAge: 15 }), actor),
      status(400),
    );
    await assert.rejects(
      ctx.events.create(input({ minAge: null }), actor),
      status(400),
    );
    await assert.rejects(
      ctx.events.create(input({ roles: [] }), actor),
      status(400),
    );
    assert.equal(ctx.persistence.store.state.events.length, 0);
  });
  it("head_to_head требует levelMin, комментарий skillLevel его не заменяет", async () => {
    await assert.rejects(
      ctx.events.create(
        input({
          format: ActivityFormat.HeadToHead,
          minParticipants: 2,
          maxParticipants: 2,
          skillLevel: "опытный",
        }),
        actor,
      ),
      status(400),
    );
    const e = await ctx.events.create(
      input({
        format: ActivityFormat.HeadToHead,
        minParticipants: 2,
        maxParticipants: 2,
        levelMin: SkillLevel.Beginner,
      }),
      actor,
    );
    assert.equal(e.skillLevel, null);
    await assert.rejects(
      ctx.events.create(
        input({ levelMin: SkillLevel.Advanced, levelMax: SkillLevel.Beginner }),
        actor,
      ),
      status(400),
    );
    await assert.rejects(
      ctx.events.create(input({ teamCount: 2, teamSize: 7 }), actor),
      status(400),
    );
  });
  it("свой вариант получает мягкие значения, team не создаёт команды участников", async () => {
    const e = await ctx.events.create(
      input({ sportId: undefined, customSportName: "Падел" }),
      actor,
    );
    assert.equal(e.beginnerFriendly, true);
    assert.equal(e.levelMin, null);
    assert.equal(e.teamCount, null);
    assert.deepEqual(e.teams, []);
    assert.deepEqual(e.roleSlots, []);
    const team = await ctx.events.create(
      input({ format: ActivityFormat.Team, teamCount: 3, teamSize: 5 }),
      actor,
    );
    assert.deepEqual(team.teams, []);
  });
  it("повторяет отменённую встречу со старым снимком и новой датой, без записей и старых идентификаторов квот", async () => {
    await football();
    const e = await ctx.events.create(input(), actor);
    await ctx.events.cancel(e.id, actor, 1, {});
    await ctx.persistence.sports.updateVersioned(1, 2, {
      template: { minAge: 99, equipment: ["Вода"] },
    });
    const copy = await ctx.events.duplicate(e.id, actor, {
      startsAt: "2026-11-20T12:00:00Z",
    });
    assert.equal(copy.status, "published");
    assert.equal(copy.seriesSourceEventId, e.id);
    assert.equal(copy.participantsCount, 0);
    assert.equal(copy.endsAt, "2026-11-20T13:30:00.000Z");
    assert.equal(copy.minAge, 16);
    assert.deepEqual(copy.equipment, ["Бутсы"]);
    assert.notEqual(copy.teams[0].id, e.teams[0].id);
    assert.notEqual(copy.roleSlots[0].id, e.roleSlots[0].id);
    await assert.rejects(
      ctx.events.duplicate(
        e.id,
        { ...actor, id: 999 },
        { startsAt: "2026-11-20T12:00:00Z" },
      ),
      status(403),
    );
    await assert.rejects(
      ctx.events.duplicate(e.id, actor, { startsAt: "2020-01-01T00:00:00Z" }),
      status(400),
    );
  });
  it("не меняет состав при confirmed, считает занятые роли/команды и свободные места", async () => {
    await football();
    const e = await ctx.events.create(input(), actor);
    const user = await ctx.persistence.users.create({
      login: "player",
      name: "Игрок",
      passwordHash: "test",
      role: UserRole.User,
    });
    await ctx.persistence.participations.create({
      eventId: e.id,
      userId: user.id,
      status: ParticipationStatus.Confirmed,
      teamId: e.teams[0].id,
      roleSlotId: e.roleSlots[0].id,
      message: null,
      answer: null,
      decisionReason: null,
      decidedByUserId: null,
      decidedAt: null,
      inviteId: null,
      firstTime: false,
      meetRequest: false,
    });
    const card = await ctx.events.publicCard(e.id);
    assert.equal(card.teams[0].taken, 1);
    assert.equal(card.roleSlots[0].taken, 1);
    assert.equal(card.spotsLeft, 13);
    await assert.rejects(
      ctx.events.update(e.id, actor, 1, { teamSize: 9 }),
      status(409),
    );
    await assert.rejects(
      ctx.events.update(e.id, actor, 1, { teamCount: 3 }),
      status(409),
    );
    const copy = await ctx.events.duplicate(e.id, actor, {
      startsAt: "2026-11-20T12:00:00Z",
    });
    assert.equal(copy.participantsCount, 0);
    assert.equal(copy.teams[0].taken, 0);
  });
  it("фильтрует по уровню/новичкам/местам; геопоиск сохраняет онлайн и сортирует до пагинации", async () => {
    const far = await ctx.events.create(
      input({
        longitude: 38,
        beginnerFriendly: false,
        levelMin: SkillLevel.Advanced,
      }),
      actor,
    );
    const near = await ctx.events.create(
      input({
        longitude: 37.62,
        levelMax: SkillLevel.Intermediate,
        maxParticipants: 1,
      }),
      actor,
    );
    const online = await ctx.events.create(
      input({
        locationType: LocationType.Online,
        latitude: null,
        longitude: null,
        onlinePlatform: "Discord",
      }),
      actor,
    );
    assert.equal(
      (await ctx.events.list({ level: SkillLevel.Beginner })).total,
      2,
    );
    assert.equal((await ctx.events.list({ beginnerFriendly: true })).total, 2);
    const query = {
      near: "55.75,37.61",
      radiusKm: 3,
      sort: EventSort.Distance,
    };
    const result = await ctx.events.list(query);
    assert.deepEqual(
      result.items.map((e) => e.id),
      [near.id, online.id],
    );
    assert.ok(
      result.items[0].distanceKm! > 0 && result.items[0].distanceKm! < 1,
    );
    assert.equal(result.items[1].distanceKm, null);
    const sorted = await ctx.events.list({
      ...query,
      radiusKm: undefined,
      limit: 1,
    });
    assert.equal(sorted.items[0].id, near.id);
    assert.equal(sorted.total, 3);
    assert.ok(
      (await ctx.events.list({ ...query, radiusKm: 100 })).items.some(
        (e) => e.id === far.id,
      ),
    );
    for (const bad of [
      { near: "91,0" },
      { near: "0,181" },
      { near: "NaN,0" },
      { near: "0,0,0" },
      { sort: EventSort.Distance },
      { radiusKm: 5 },
    ])
      await assert.rejects(ctx.events.list(bad), status(400));
    assert.equal((await ctx.events.list({ hasSpots: false })).total, 0);
    const user = await ctx.persistence.users.create({
      login: "p",
      name: "Игрок",
      passwordHash: "test",
      role: UserRole.User,
    });
    await ctx.persistence.participations.create({
      eventId: near.id,
      userId: user.id,
      status: ParticipationStatus.Confirmed,
      teamId: null,
      roleSlotId: null,
      message: null,
      answer: null,
      decisionReason: null,
      decidedByUserId: null,
      decidedAt: null,
      inviteId: null,
      firstTime: false,
      meetRequest: false,
    });
    assert.equal(
      (await ctx.events.list({ hasSpots: false })).items[0].id,
      near.id,
    );
    assert.equal((await ctx.events.list({ hasSpots: true })).total, 2);
  });
});
