import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { hashPassword } from "../auth/crypto";
import { CLOCK } from "../common/clock";
import { EventsModule } from "../events/events.module";
import { InvitesModule } from "../invites/invites.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { SkillLevel } from "../profiles/profile-enums";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { WEEKEND_MORNING } from "../testing/recommendation-fixtures";
import { UserRole } from "../users/user-role.enum";
import { RecommendationsModule } from "./recommendations.module";

const FOOTBALL = 1;
const CHESS = 2;
/** Сб 24.10.2026 10:00 МСК; часы теста — пн 19.10. */
const SATURDAY_10 = "2026-10-24T07:00:00.000Z";
const SATURDAY_1130 = "2026-10-24T08:30:00.000Z";

interface Candidate {
  user: { id: number; name: string };
  level: string | null;
  roleCodes: string[];
  score: number;
  reasons: { code: string; text: string }[];
}

function record(value: unknown): Record<string, unknown> {
  assert.ok(
    value !== null && typeof value === "object" && !Array.isArray(value),
  );
  return value as Record<string, unknown>;
}

describe("E3: подбор людей организатору и адресное приглашение через HTTP", () => {
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  let app: INestApplication;
  let base: string;
  const tokens: Record<string, string> = {};
  const ids: Record<string, number> = {};

  async function call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    return {
      status: response.status,
      body: raw ? (JSON.parse(raw) as unknown) : null,
      cache: response.headers.get("cache-control"),
    };
  }

  async function account(key: string, role = UserRole.User) {
    const login = `${key}.e3`;
    const user = await persistence.users.create({
      login,
      name: login,
      role,
      passwordHash: await hashPassword("password-123"),
    });
    const response = await call("POST", "/login", undefined, {
      login,
      password: "password-123",
    });
    assert.equal(response.status, 200);
    tokens[key] = String(record(response.body).access_token);
    ids[key] = user.id;
  }

  async function football(
    level: SkillLevel | null,
    roleCodes: string[] = [],
    ...keys: string[]
  ) {
    for (const key of keys)
      await persistence.profiles.saveInterest(ids[key], FOOTBALL, {
        level,
        roleCodes,
      });
  }

  /** Футбол «игра с составом»: 2 команды по 5, по вратарю в каждой, Любитель и выше. */
  async function event(token = tokens.owner, extra = {}) {
    const response = await call("POST", "/events", token, {
      sportId: FOOTBALL,
      title: "Футбол в субботу",
      description: "Бесплатная игра",
      location: "Лужники",
      latitude: 55.715,
      longitude: 37.553,
      registrationMode: "free",
      format: "player_game",
      minParticipants: 2,
      maxParticipants: 10,
      teamCount: 2,
      teamSize: 5,
      levelMin: "intermediate",
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
      startsAt: SATURDAY_10,
      endsAt: SATURDAY_1130,
      ...extra,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return record(response.body);
  }

  async function candidates(id: number, query = "", token = tokens.owner) {
    const response = await call(
      "GET",
      `/events/${id}/candidates${query}`,
      token,
    );
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.cache, "private, no-store");
    assert.ok(Array.isArray(response.body));
    return response.body as Candidate[];
  }

  async function inviteCount(id: number) {
    const response = await call("GET", `/events/${id}/invites`, tokens.owner);
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));
    return response.body.length;
  }

  before(async () => {
    persistence.store.seedSports(TEST_SPORTS);
    @Module({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [
            () => ({
              AUTH_JWT_SECRET: TEST_AUTH_CONFIG.jwtSecret,
              NODE_ENV: "test",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        EventsModule,
        NotificationsModule,
        InvitesModule,
        RecommendationsModule,
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, {
      logger: false,
      abortOnError: false,
    });
    app.get<{ now(): Date }>(CLOCK).now = () => clock.now();
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = (await app.getUrl()).replace("[::1]", "127.0.0.1");
    for (const key of [
      "owner",
      "rival",
      "goalie",
      "defender",
      "novice",
      "unsure",
      "chess",
      "joined",
      "banned",
      "refused",
    ])
      await account(key);
    await account("admin", UserRole.Admin);
    await account("club", UserRole.Organization);

    await football(SkillLevel.Intermediate, ["goalkeeper"], "goalie");
    await persistence.profiles.saveProfile(
      ids.goalie,
      { preferredTimeRanges: WEEKEND_MORNING },
      clock.now(),
    );
    await football(SkillLevel.Advanced, ["defender"], "defender");
    await football(SkillLevel.Beginner, [], "novice");
    await persistence.profiles.saveProfile(
      ids.novice,
      { preferredTimeRanges: WEEKEND_MORNING },
      clock.now(),
    );
    await football(null, [], "unsure");
    await persistence.profiles.saveInterest(ids.chess, CHESS, {
      level: SkillLevel.Advanced,
    });
    await football(
      SkillLevel.Intermediate,
      ["goalkeeper"],
      "owner",
      "joined",
      "banned",
      "refused",
      "admin",
      "club",
    );
  });

  after(async () => {
    await app?.close();
  });

  it("приватные группы кандидатов не раскрываются организатору и не меняют выдачу", async () => {
    const group = await persistence.specialGroups.create({
      name: "Люди 65+",
      description: "Адаптированные условия",
      sortOrder: 60,
    });
    const id = Number(
      (await event(tokens.owner, { specialGroupId: group.id })).id,
    );
    const before = await candidates(id);
    await persistence.profiles.saveProfile(
      ids.goalie,
      { preferredSpecialGroupIds: [group.id] },
      clock.now(),
    );
    await persistence.profiles.saveProfile(
      ids.defender,
      { preferredSpecialGroupIds: [group.id] },
      clock.now(),
    );
    const after = await candidates(id);
    assert.deepEqual(after, before);
    assert.doesNotMatch(
      JSON.stringify(after),
      /preferredSpecialGroupIds|special_group|Подходит для:/,
    );
  });

  it("кандидаты по баллам с причинами; исключены автор, записанные, заблокированные, «Не подходит», чужой вид и не-участники", async () => {
    const past = Number(
      (
        await event(tokens.owner, {
          format: "open_group",
          minParticipants: null,
          maxParticipants: null,
          teamCount: null,
          teamSize: null,
          levelMin: null,
          roles: [],
        })
      ).id,
    );
    assert.equal(
      (await call("POST", `/events/${past}/participation`, tokens.defender, {}))
        .status,
      201,
    );

    const id = Number((await event()).id);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, tokens.joined, {}))
        .status,
      201,
    );
    assert.equal(
      (
        await call("PUT", `/events/${id}/bans/${ids.banned}`, tokens.owner, {
          reason: "Грубил",
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/feedback`, tokens.refused, {
          type: "not_interested",
          reason: "other",
        })
      ).status,
      201,
    );

    const list = await candidates(id);
    assert.deepEqual(
      list.map((item) => [item.user.name, item.score]),
      [
        ["goalie.e3", 90],
        ["defender.e3", 50],
        ["novice.e3", 20],
        ["unsure.e3", 0],
      ],
    );
    assert.deepEqual(list[0], {
      user: { id: ids.goalie, name: "goalie.e3" },
      level: "intermediate",
      roleCodes: ["goalkeeper"],
      score: 90,
      reasons: [
        { code: "level", text: "Уровень: Любитель" },
        { code: "role", text: "Роль: вратарь" },
        { code: "time", text: "Удобное время: суббота утром" },
      ],
    });
    assert.deepEqual(
      list[1].reasons.map((reason) => reason.code),
      ["level", "organizer"],
    );
    assert.deepEqual(list[3].reasons, [
      { code: "sport", text: "Занимается: Футбол" },
    ]);
    assert.equal(JSON.stringify(list).includes("login"), false);

    assert.deepEqual(
      (await candidates(id, "?roleCode=goalkeeper&limit=1")).map(
        (item) => item.user.name,
      ),
      ["goalie.e3"],
    );
    const stored = (await persistence.events.findById(id))!;
    const team = stored.teams[1].id;
    assert.equal((await candidates(id, `?teamId=${team}`))[0].score, 90);
  });

  it("доступ и проверки запроса: 401, 403 чужому организатору, 404, 400 для чужой роли и команды", async () => {
    const id = Number((await event()).id);
    assert.equal((await call("GET", `/events/${id}/candidates`)).status, 401);
    assert.equal(
      (await call("GET", `/events/${id}/candidates`, tokens.rival)).status,
      403,
    );
    assert.equal(
      (await call("GET", `/events/99999/candidates`, tokens.owner)).status,
      404,
    );
    for (const query of ["?roleCode=defender", "?teamId=99999", "?limit=51"])
      assert.equal(
        (await call("GET", `/events/${id}/candidates${query}`, tokens.owner))
          .status,
        400,
        query,
      );
  });

  it("отменённое мероприятие и свой вариант вида спорта — пустой список", async () => {
    const id = Number((await event()).id);
    const etag = (
      await fetch(`${base}/api/v1/events/${id}`, {
        headers: { authorization: `Bearer ${tokens.owner}` },
      })
    ).headers.get("etag");
    assert.ok(etag);
    const cancelled = await fetch(`${base}/api/v1/events/${id}/cancel`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${tokens.owner}`,
        "if-match": etag,
      },
      body: JSON.stringify({ reason: "Поле закрыто" }),
    });
    assert.equal(cancelled.status, 200, await cancelled.text());
    assert.deepEqual(await candidates(id), []);

    const custom = await call("POST", "/events", tokens.owner, {
      customSportName: "Падел",
      title: "Падел",
      description: "Играем",
      location: "Корты",
      latitude: 55.7,
      longitude: 37.6,
      startsAt: SATURDAY_10,
    });
    assert.equal(custom.status, 201, JSON.stringify(custom.body));
    assert.deepEqual(await candidates(Number(record(custom.body).id)), []);
  });

  it("«Пригласить»: одноразовая ссылка + уведомление со ссылкой; повтор — 409; принятие записывает на роль", async () => {
    const created = await event();
    const id = Number(created.id);
    const stored = (await persistence.events.findById(id))!;
    const slot = stored.roleSlots[0];

    const invited = await call(
      "POST",
      `/events/${id}/invitations`,
      tokens.owner,
      { userId: ids.goalie, roleSlotId: slot.id },
    );
    assert.equal(invited.status, 201, JSON.stringify(invited.body));
    assert.equal(invited.cache, "private, no-store");
    const invite = record(invited.body);
    assert.equal(invite.maxUses, 1);
    assert.equal(invite.usedCount, 0);
    assert.equal(invite.state, "active");
    assert.equal(invite.roleSlotId, slot.id);
    assert.equal(invite.teamId, slot.teamId);
    assert.equal(invite.label, "Приглашение: goalie.e3");
    assert.equal(invite.url, `/invite/${String(invite.token)}`);

    const inbox = await call("GET", "/me/notifications", tokens.goalie);
    assert.equal(inbox.status, 200);
    const items = record(inbox.body).items as Record<string, unknown>[];
    const notification = items.find(
      (item) => item.type === "invitation_received",
    );
    assert.ok(notification);
    assert.equal(notification.link, invite.url);
    assert.match(String(notification.body), /«Футбол в субботу»/);

    const repeat = await call(
      "POST",
      `/events/${id}/invitations`,
      tokens.owner,
      { userId: ids.goalie },
    );
    assert.equal(repeat.status, 409);
    assert.equal(record(repeat.body).message, "Этого участника уже пригласили");
    assert.equal(await inviteCount(id), 1);

    const accepted = await call(
      "POST",
      `/invites/${String(invite.token)}/accept`,
      tokens.goalie,
      {},
    );
    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
    assert.equal(record(accepted.body).status, "confirmed");
    assert.equal(record(accepted.body).roleSlotId, slot.id);
    assert.equal(
      (await candidates(id)).some((item) => item.user.id === ids.goalie),
      false,
    );
  });

  it("«Пригласить»: 403 чужому организатору, 404 не участнику, 400 себе и чужой роли, 409 записанному и заблокированному", async () => {
    const id = Number((await event()).id);
    const invite = (token: string, body: Record<string, unknown>) =>
      call("POST", `/events/${id}/invitations`, token, body);

    assert.equal(
      (await invite(tokens.rival, { userId: ids.novice })).status,
      403,
    );
    assert.equal(
      (
        await call("POST", `/events/99999/invitations`, tokens.owner, {
          userId: ids.novice,
        })
      ).status,
      404,
    );
    for (const userId of [99999, ids.admin, ids.club])
      assert.equal((await invite(tokens.owner, { userId })).status, 404);
    assert.equal(
      (await invite(tokens.owner, { userId: ids.owner })).status,
      400,
    );
    assert.equal(
      (await invite(tokens.owner, { userId: ids.novice, roleSlotId: 99999 }))
        .status,
      400,
    );
    assert.equal((await invite(tokens.owner, {})).status, 400);

    assert.equal(
      (await call("POST", `/events/${id}/participation`, tokens.joined, {}))
        .status,
      201,
    );
    assert.equal(
      (await invite(tokens.owner, { userId: ids.joined })).status,
      409,
    );
    assert.equal(
      (await call("PUT", `/events/${id}/bans/${ids.banned}`, tokens.owner, {}))
        .status,
      200,
    );
    assert.equal(
      (await invite(tokens.owner, { userId: ids.banned })).status,
      409,
    );
    assert.equal(await inviteCount(id), 0);
  });
});
