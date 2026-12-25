import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { hashPassword } from "../auth/crypto";
import { systemClock } from "../common/clock";
import { EventsModule } from "../events/events.module";
import { RegistrationMode, EventStatus } from "../events/activity-format";
import { ParticipationStatus } from "./participation-status.enum";
import { SkillLevel } from "../profiles/profile-enums";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { UserRole } from "../users/user-role.enum";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";

function record(value: unknown): Record<string, unknown> {
  assert.ok(
    value !== null && typeof value === "object" && !Array.isArray(value),
  );
  return value as Record<string, unknown>;
}
function items(value: unknown): Record<string, unknown>[] {
  const page = record(value);
  assert.ok(Array.isArray(page.items));
  return page.items.map(record);
}

describe("B2.2: запись через HTTP с настоящими JWT без PostgreSQL", () => {
  const persistence = createInMemoryPersistence(systemClock);
  let app: INestApplication;
  let base: string;
  let owner: string;
  let bob: string;
  let carol: string;
  let admin: string;
  let organization: string;
  let bobId: number;

  async function call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
    version?: string,
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(version ? { "if-match": version } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    const payload: unknown = raw ? JSON.parse(raw) : undefined;
    return {
      status: response.status,
      body: payload,
      cacheControl: response.headers.get("cache-control"),
      vary: response.headers.get("vary"),
    };
  }

  async function account(login: string, role = UserRole.User) {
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
    return { token: String(record(response.body).access_token), id: user.id };
  }

  async function event(
    mode = RegistrationMode.Free,
    maxParticipants: number | null = null,
    overrides: Record<string, unknown> = {},
  ) {
    const response = await call("POST", "/events", owner, {
      sportId: 1,
      title: "Встреча B2.2",
      description: "Играем вместе",
      location: "Москва",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      registrationMode: mode,
      maxParticipants,
      ...overrides,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    const id = Number(record(response.body).id);
    return id;
  }

  it("B5: исключение освобождает место, скрывает privateInfo и разрешает новую запись", async () => {
    const id = await event(RegistrationMode.Free, 1, {
      privateInfo: "Только участникам",
    });
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    const removed = await call(
      "POST",
      `/events/${id}/participations/${pid}/remove`,
      owner,
      { reason: "  Нарушение правил  " },
    );
    assert.equal(removed.status, 200);
    assert.equal(record(removed.body).status, "removed");
    assert.equal(record(removed.body).decisionReason, "Нарушение правил");
    assert.ok(record(removed.body).decidedAt);
    assert.deepEqual(record(removed.body).user, { id: bobId, name: "bob.b22" });
    assert.equal(await persistence.participations.countConfirmed(id), 0);
    assert.deepEqual(
      (await call("GET", `/events/${id}/participants`)).body,
      [],
    );
    assert.equal(
      record((await call("GET", `/events/${id}`, bob)).body).privateInfo,
      null,
    );
    assert.ok(
      persistence.store.state.notifications.some(
        (n) =>
          n.type === "participation_removed" &&
          n.payload?.participationId === pid &&
          n.userId === bobId &&
          n.body.includes("Нарушение правил") &&
          n.link === `/events/${id}`,
      ),
    );
    assert.equal(
      (await call("POST", `/events/${id}/participation`, carol, {})).status,
      201,
    );
    await call("DELETE", `/events/${id}/participation`, carol);
    const again = await call("POST", `/events/${id}/participation`, bob, {});
    assert.equal(again.status, 201);
    assert.equal(record(again.body).id, pid);
    assert.equal(record(again.body).decisionReason, null);
  });

  it("B5: исключает pending и waitlisted, но не неактивные статусы", async () => {
    const id = await event(RegistrationMode.Application);
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    for (const status of ["pending", "waitlisted"] as const) {
      await persistence.participations.update(pid, {
        status:
          status === "pending"
            ? ParticipationStatus.Pending
            : ParticipationStatus.Waitlisted,
      });
      assert.equal(
        (
          await call(
            "POST",
            `/events/${id}/participations/${pid}/remove`,
            owner,
            { reason: "Причина исключения" },
          )
        ).status,
        200,
      );
    }
    for (const status of [
      ParticipationStatus.Removed,
      ParticipationStatus.Cancelled,
      ParticipationStatus.Rejected,
    ]) {
      await persistence.participations.update(pid, { status });
      assert.equal(
        (
          await call(
            "POST",
            `/events/${id}/participations/${pid}/remove`,
            owner,
            { reason: "Причина исключения" },
          )
        ).status,
        409,
      );
    }
  });

  it("B5: бан идемпотентен, действует только на одно событие, разбан не восстанавливает участие", async () => {
    const id = await event(RegistrationMode.Free, 1);
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    const url = `/events/${id}/bans/${bobId}`;
    const banned = await call("PUT", url, owner, {
      reason: "Нарушение правил",
    });
    assert.equal(banned.status, 200);
    assert.equal(
      record((await call("GET", `/events/${id}`, bob)).body).isBanned,
      true,
    );
    assert.equal(
      record((await call("GET", `/events/${id}`, carol)).body).isBanned,
      false,
    );
    assert.equal(
      record((await call("GET", `/events/${id}`)).body).isBanned,
      false,
    );
    assert.deepEqual(record(banned.body).user, { id: bobId, name: "bob.b22" });
    const repeated = await call("PUT", url, owner, {
      reason: "Другая причина",
    });
    assert.equal(repeated.status, 200);
    assert.deepEqual(repeated.body, banned.body);
    assert.deepEqual((await call("GET", `/events/${id}/bans`, owner)).body, [
      banned.body,
    ]);
    assert.equal(
      (await persistence.participations.findById(pid))!.status,
      "removed",
    );
    assert.equal(await persistence.participations.countConfirmed(id), 0);
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) =>
          n.type === "participation_removed" &&
          n.payload?.participationId === pid,
      ).length,
      1,
    );
    const forbidden = await call(
      "POST",
      `/events/${id}/participation`,
      bob,
      {},
    );
    assert.equal(forbidden.status, 403);
    assert.equal(
      record(forbidden.body).message,
      "Организатор ограничил вашу запись на это мероприятие",
    );
    const other = await event();
    assert.equal(
      (await call("POST", `/events/${other}/participation`, bob, {})).status,
      201,
    );
    assert.equal((await call("DELETE", url, owner)).status, 204);
    assert.equal(
      record((await call("GET", `/events/${id}`, bob)).body).isBanned,
      false,
    );
    assert.equal((await call("DELETE", url, owner)).status, 204);
    assert.deepEqual((await call("GET", `/events/${id}/bans`, owner)).body, []);
    assert.equal(
      (await persistence.participations.findById(pid))!.status,
      "removed",
    );
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
  });

  it("B5: бан без причины и без записи; pending/waitlisted также исключаются", async () => {
    const id = await event(RegistrationMode.Application);
    const url = `/events/${id}/bans/${bobId}`;
    const banned = await call("PUT", url, owner);
    assert.equal(banned.status, 200);
    assert.equal(record(banned.body).reason, null);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      403,
    );
    assert.equal(
      await persistence.participations.findByEventAndUser(id, bobId),
      null,
    );
    await call("DELETE", url, owner);
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    for (const status of [
      ParticipationStatus.Pending,
      ParticipationStatus.Waitlisted,
    ]) {
      await persistence.participations.update(pid, { status });
      assert.equal((await call("PUT", url, owner, {})).status, 200);
      assert.equal(
        (await persistence.participations.findById(pid))!.status,
        "removed",
      );
      await call("DELETE", url, owner);
    }
    await persistence.participations.update(pid, {
      status: ParticipationStatus.Pending,
    });
    await persistence.transactions.run(async (repos) => {
      await repos.events.findById(id, true);
      await repos.eventBans.create(id, bobId, null);
    });
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${pid}/approve`,
          owner,
          {},
        )
      ).status,
      403,
    );
  });

  it("B5: только автор, строгая причина, защита чужого pid и неизвестного пользователя", async () => {
    const id = await event();
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    const remove = `/events/${id}/participations/${pid}/remove`;
    const ban = `/events/${id}/bans/${bobId}`;
    for (const token of [bob, admin, organization]) {
      assert.equal(
        (await call("POST", remove, token, { reason: "Причина исключения" }))
          .status,
        403,
      );
      assert.equal((await call("PUT", ban, token, {})).status, 403);
      assert.equal((await call("DELETE", ban, token)).status, 403);
      assert.equal(
        (await call("GET", `/events/${id}/bans`, token)).status,
        403,
      );
    }
    for (const [method, path, body] of [
      ["POST", remove, { reason: "Причина" }],
      ["PUT", ban, {}],
      ["DELETE", ban, undefined],
      ["GET", `/events/${id}/bans`, undefined],
    ] as const) {
      assert.equal((await call(method, path, undefined, body)).status, 401);
    }
    for (const body of [
      {},
      { reason: null },
      { reason: 42 },
      { reason: "    " },
      { reason: "1234" },
      { reason: "x".repeat(501) },
      { reason: "Причина", userId: bobId },
    ]) {
      assert.equal((await call("POST", remove, owner, body)).status, 400);
    }
    for (const body of [
      { reason: null },
      { reason: 42 },
      { reason: "x".repeat(501) },
      { userId: bobId },
    ]) {
      assert.equal((await call("PUT", ban, owner, body)).status, 400);
    }
    const other = await event();
    assert.equal(
      (
        await call(
          "POST",
          `/events/${other}/participations/${pid}/remove`,
          owner,
          { reason: "Причина" },
        )
      ).status,
      404,
    );
    assert.equal(
      (await call("PUT", `/events/${id}/bans/2147483647`, owner, {})).status,
      404,
    );
    assert.equal(
      (await call("PUT", `/events/${id}/bans/bad`, owner, {})).status,
      404,
    );
    assert.equal(
      (await call("GET", "/events/2147483647/bans", owner)).status,
      404,
    );
    assert.equal(
      (await persistence.participations.findById(pid))!.status,
      "confirmed",
    );
    assert.deepEqual((await call("GET", `/events/${id}/bans`, owner)).body, []);
  });

  it("B5: одновременные бан и запись заканчиваются баном без активного участия", async () => {
    const id = await event();
    const responses = await Promise.all([
      call("POST", `/events/${id}/participation`, bob, {}),
      call("PUT", `/events/${id}/bans/${bobId}`, owner, {}),
    ]);
    assert.ok([201, 403].includes(responses[0]!.status));
    assert.equal(responses[1]!.status, 200);
    assert.equal(await persistence.participations.countConfirmed(id), 0);
    const participation = await persistence.participations.findByEventAndUser(
      id,
      bobId,
    );
    assert.ok(!participation || participation.status === "removed");
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      403,
    );
  });

  it("B5/C4.1: ошибки исключения и уведомления откатывают действие", async () => {
    const id = await event();
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    const update = persistence.participations.update;
    persistence.participations.update = async () => {
      throw new Error("Ошибка сохранения");
    };
    try {
      assert.equal(
        (await call("PUT", `/events/${id}/bans/${bobId}`, owner, {})).status,
        500,
      );
    } finally {
      persistence.participations.update = update;
    }
    assert.equal(await persistence.eventBans.find(id, bobId), null);
    assert.equal(
      (await persistence.participations.findById(pid))!.status,
      "confirmed",
    );
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) =>
          n.payload?.participationId === pid &&
          n.type === "participation_removed",
      ).length,
      0,
    );
    const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
    const notify = port.notify;
    port.notify = async (tx, input) => {
      await notify.call(port, tx, input);
      throw new Error("Нет доставки");
    };
    try {
      assert.equal(
        (
          await call(
            "POST",
            `/events/${id}/participations/${pid}/remove`,
            owner,
            { reason: "Нарушение правил" },
          )
        ).status,
        500,
      );
    } finally {
      port.notify = notify;
    }
    assert.equal(
      (await persistence.participations.findById(pid))!.status,
      "confirmed",
    );
  });

  it("B4: автоназначение балансирует команды, освобождённое место используется повторно", async () => {
    const id = await event(RegistrationMode.Free, 4, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 2,
    });
    const stored = (await persistence.events.findById(id))!;
    const [a, b] = stored.teams.sort((a, b) => a.id - b.id);
    const first = await call("POST", `/events/${id}/participation`, bob, {});
    assert.equal(first.status, 201);
    assert.equal(record(first.body).teamId, a.id);
    const second = await call("POST", `/events/${id}/participation`, carol, {});
    assert.equal(second.status, 201);
    assert.equal(record(second.body).teamId, b.id);
    await call("DELETE", `/events/${id}/participation`, bob);
    const rejoined = await call("POST", `/events/${id}/participation`, bob, {});
    assert.equal(record(rejoined.body).teamId, a.id);
    const card = record((await call("GET", `/events/${id}`)).body);
    assert.ok(Array.isArray(card.teams));
    assert.deepEqual(
      card.teams.map((team) => record(team).taken),
      [1, 1],
    );
  });

  it("B4: квоты ролей и команды сериализуют конкурентную запись", async () => {
    const id = await event(RegistrationMode.Free, 10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 2,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const teamId = stored.teams[0].id;
    const roleSlotId = stored.roleSlots[0].id;
    const responses = await Promise.all(
      [bob, carol].map((token) =>
        call("POST", `/events/${id}/participation`, token, {
          teamId,
          roleSlotId,
        }),
      ),
    );
    assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
    const loser = responses[0].status === 409 ? bob : carol;
    assert.equal(
      (await call("POST", `/events/${id}/participation`, loser, { teamId }))
        .status,
      201,
    );
    const extra = await account("extra.b4");
    assert.equal(
      (
        await call("POST", `/events/${id}/participation`, extra.token, {
          teamId,
        })
      ).status,
      409,
    );
    const card = record((await call("GET", `/events/${id}`)).body);
    assert.ok(Array.isArray(card.roleSlots));
    assert.equal(record(card.roleSlots[0]).taken, 1);
  });

  it("B4: места под роли нельзя занять без роли; чужие команда/слот отклоняются", async () => {
    const id = await event(RegistrationMode.Free, 10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 1,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      409,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/participation`, bob, {
          teamId: stored.teams[1].id,
          roleSlotId: stored.roleSlots[0].id,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/participation`, bob, {
          teamId: 999999,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call("POST", `/events/${id}/participation`, bob, {
          roleSlotId: stored.roleSlots[0].id,
        })
      ).status,
      201,
    );
  });

  it("B4: заявки сохраняют команду/роль без резерва, approve проверяет последнюю квоту", async () => {
    const id = await event(RegistrationMode.Application, 10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const roleSlotId = stored.roleSlots[0].id;
    const requests = await Promise.all(
      [bob, carol].map((token) =>
        call("POST", `/events/${id}/participation`, token, { roleSlotId }),
      ),
    );
    for (const response of requests) {
      assert.equal(response.status, 201);
      assert.equal(record(response.body).roleSlotId, roleSlotId);
      assert.equal(record(response.body).teamId, stored.teams[0].id);
    }
    assert.equal(await persistence.participations.countConfirmed(id), 0);
    const decisions = await Promise.all(
      requests.map((r) =>
        call(
          "POST",
          `/events/${id}/participations/${record(r.body).id}/approve`,
          owner,
          {},
        ),
      ),
    );
    assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
  });

  it("B4: собрать команду атомарно записывает капитана, правки разрешены только ему", async () => {
    const id = await event(RegistrationMode.Application, null, {
      format: "team",
      teamCount: 1,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    assert.equal(
      (await call("POST", `/events/${id}/teams`, undefined, {})).status,
      401,
    );
    assert.equal(
      (await call("POST", `/events/${id}/teams`, owner, {})).status,
      403,
    );
    assert.equal(
      (await call("POST", `/events/${id}/participation`, carol, {})).status,
      409,
    );
    const created = await call("POST", `/events/${id}/teams`, bob, {
      name: " Друзья ",
      lookingFor: ["goalkeeper"],
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const teamId = Number(record(created.body).id);
    assert.equal(record(created.body).name, "Друзья");
    assert.equal(record(created.body).taken, 1);
    assert.deepEqual(record(created.body).captain, {
      id: bobId,
      name: "bob.b22",
    });
    assert.equal(
      (await persistence.participations.findByEventAndUser(id, bobId))?.status,
      ParticipationStatus.Confirmed,
    );
    assert.equal(
      (await call("POST", `/events/${id}/teams`, carol, {})).status,
      409,
    );
    assert.equal(
      (
        await call("PATCH", `/events/${id}/teams/${teamId}`, carol, {
          name: "Чужая",
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await call("PATCH", `/events/${id}/teams/${teamId}`, bob, {
          capacity: 99,
        })
      ).status,
      400,
    );
    const updated = await call("PATCH", `/events/${id}/teams/${teamId}`, bob, {
      name: "Новые друзья",
      lookingFor: [],
    });
    assert.equal(updated.status, 200);
    assert.equal(record(updated.body).name, "Новые друзья");
    assert.deepEqual(record(updated.body).lookingFor, []);
    const card = record((await call("GET", `/events/${id}`)).body);
    assert.ok(Array.isArray(card.teams));
    assert.deepEqual(record(card.teams[0]).captain, {
      id: bobId,
      name: "bob.b22",
    });
    const free = await event();
    assert.equal(
      (await call("POST", `/events/${free}/teams`, carol, {})).status,
      409,
    );
    await call("DELETE", `/events/${id}/participation`, bob);
    assert.equal(
      (
        await call("PATCH", `/events/${id}/teams/${teamId}`, bob, {
          name: "Нет",
        })
      ).status,
      403,
    );
  });

  it("B4: сбой записи капитана откатывает команду и слоты", async () => {
    const id = await event(RegistrationMode.Application, null, {
      format: "team",
      teamCount: 2,
      teamSize: 3,
    });
    const original = persistence.participations.create;
    persistence.participations.create = async () => {
      throw new Error("Ошибка записи");
    };
    try {
      assert.equal(
        (await call("POST", `/events/${id}/teams`, bob, {})).status,
        500,
      );
    } finally {
      persistence.participations.create = original;
    }
    assert.equal((await persistence.events.findById(id))!.teams.length, 0);
    assert.equal((await persistence.events.findById(id))!.roleSlots.length, 0);
    assert.equal(await persistence.participations.countConfirmed(id), 0);
  });

  it("B4: конкурентное создание последней команды даёт одного капитана", async () => {
    const id = await event(RegistrationMode.Application, null, {
      format: "team",
      teamCount: 1,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const responses = await Promise.all(
      [bob, carol].map((token) =>
        call("POST", `/events/${id}/teams`, token, {}),
      ),
    );
    assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
    const stored = (await persistence.events.findById(id))!;
    assert.equal(stored.teams.length, 1);
    assert.equal(stored.roleSlots.length, 1);
    assert.equal(stored.roleSlots[0].teamId, stored.teams[0].id);
    assert.equal(await persistence.participations.countConfirmed(id), 1);
  });

  before(async () => {
    persistence.store.seedSports(TEST_SPORTS);
    @Module({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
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
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, {
      logger: false,
      abortOnError: false,
    });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    owner = (await account("owner.b22")).token;
    const user = await account("bob.b22");
    bob = user.token;
    bobId = user.id;
    carol = (await account("carol.b22")).token;
    admin = (await account("admin.b22", UserRole.Admin)).token;
    organization = (await account("org.b22", UserRole.Organization)).token;
  });
  after(async () => {
    await app?.close();
  });

  it("B2.3: состав батчем раскрывает только автору уровень и роли по виду спорта", async () => {
    await persistence.profiles.saveInterest(bobId, 1, {
      level: SkillLevel.Intermediate,
      roleCodes: ["goalkeeper"],
    });
    await persistence.profiles.saveInterest(bobId, 2, {
      level: SkillLevel.Advanced,
      roleCodes: ["other-sport-role"],
    });
    const id = await event(RegistrationMode.Application);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    assert.equal(
      (await call("POST", `/events/${id}/participation`, carol, {})).status,
      201,
    );

    const repository = persistence.participations;
    const batch = repository.participantProfiles;
    let batches = 0;
    repository.participantProfiles = async (ids, sportId) => {
      batches++;
      assert.equal(ids.length, 2);
      assert.equal(sportId, 1);
      return batch.call(repository, ids, sportId);
    };
    try {
      assert.equal(
        (await call("GET", `/events/${id}/participations`, bob)).status,
        403,
      );
      assert.equal(
        (await call("GET", `/events/${id}/participations`)).status,
        401,
      );
      assert.equal(batches, 0);
      const response = await call(
        "GET",
        `/events/${id}/participations?status=pending`,
        owner,
      );
      assert.equal(response.status, 200);
      assert.equal(batches, 1);
      const rows = items(response.body);
      const bobRow = rows.find((p) => record(p.user).id === bobId)!;
      const carolRow = rows.find((p) => record(p.user).id !== bobId)!;
      assert.equal(bobRow.level, SkillLevel.Intermediate);
      assert.deepEqual(bobRow.roleCodes, ["goalkeeper"]);
      assert.equal(carolRow.level, null);
      assert.deepEqual(carolRow.roleCodes, []);
      assert.deepEqual(bobRow.user, { id: bobId, name: "bob.b22" });
    } finally {
      repository.participantProfiles = batch;
    }

    const publicEvent = await event();
    await call("POST", `/events/${publicEvent}/participation`, bob, {});
    const publicRows = (
      await call("GET", `/events/${publicEvent}/participants`)
    ).body;
    assert.deepEqual(publicRows, [
      { id: bobId, name: "bob.b22", teamId: null, roleSlotId: null },
    ]);
    const ownRows = items((await call("GET", "/me/participations", bob)).body);
    assert.ok(ownRows.every((p) => !("level" in p) && !("roleCodes" in p)));
  });

  it("B2.3: свой вариант не раскрывает профиль даже при оставшемся интересе", async () => {
    const id = await event(RegistrationMode.Free, null, {
      sportId: undefined,
      customSportName: "Падел B2.3",
    });
    const sportId = (await persistence.events.findById(id))!.sportId;
    await persistence.profiles.saveInterest(bobId, sportId, {
      level: SkillLevel.Advanced,
      roleCodes: ["custom-role"],
    });
    await call("POST", `/events/${id}/participation`, bob, {});
    const response = await call("GET", `/events/${id}/participations`, owner);
    assert.equal(response.status, 200);
    assert.equal(items(response.body)[0].level, null);
    assert.deepEqual(items(response.body)[0].roleCodes, []);
  });

  it("B8: сохраняет независимые флаги, раскрывает их автору и участнику, но не публично", async () => {
    for (const mode of [RegistrationMode.Free, RegistrationMode.Application]) {
      const id = await event(mode);
      for (const flags of [
        { firstTime: true, meetRequest: true },
        { firstTime: false, meetRequest: true },
        { firstTime: true, meetRequest: false },
        { firstTime: false, meetRequest: false },
        {},
      ]) {
        const expected = {
          firstTime: flags.firstTime ?? false,
          meetRequest: flags.meetRequest ?? false,
        };
        const joined = await call(
          "POST",
          `/events/${id}/participation`,
          bob,
          flags,
        );
        assert.equal(joined.status, 201);
        const pid = Number(record(joined.body).id);
        const stored = await persistence.participations.findById(pid);
        assert.ok(stored);
        const roster = await call("GET", `/events/${id}/participations`, owner);
        assert.equal(roster.status, 200);
        const card = record((await call("GET", `/events/${id}`, bob)).body);
        for (const value of [
          record(joined.body),
          stored,
          items(roster.body)[0],
          record(card.myParticipation),
        ]) {
          assert.equal(value.firstTime, expected.firstTime);
          assert.equal(value.meetRequest, expected.meetRequest);
        }
        if (mode === RegistrationMode.Application) {
          const approved = await call(
            "POST",
            `/events/${id}/participations/${pid}/approve`,
            owner,
            {},
          );
          assert.equal(approved.status, 200);
          assert.equal(record(approved.body).firstTime, expected.firstTime);
          assert.equal(record(approved.body).meetRequest, expected.meetRequest);
        }
        for (const token of [undefined, carol]) {
          const publicList = await call(
            "GET",
            `/events/${id}/participants`,
            token,
          );
          assert.equal(publicList.status, 200);
          assert.deepEqual(publicList.body, [
            { id: bobId, name: "bob.b22", teamId: null, roleSlotId: null },
          ]);
          const publicCard = record(
            (await call("GET", `/events/${id}`, token)).body,
          );
          assert.equal(publicCard.myParticipation, null);
          assert.equal("firstTime" in publicCard, false);
          assert.equal("meetRequest" in publicCard, false);
        }
        assert.equal(
          (await call("GET", `/events/${id}/participations`, carol)).status,
          403,
        );
        assert.equal(
          (await call("DELETE", `/events/${id}/participation`, bob)).status,
          204,
        );
      }
    }
  });

  it("B8: принимает только JSON boolean и не создаёт запись при невалидных флагах", async () => {
    const id = await event();
    for (const field of ["firstTime", "meetRequest"]) {
      for (const value of ["true", "false", 0, 1, null, [], {}]) {
        const response = await call(
          "POST",
          `/events/${id}/participation`,
          bob,
          { [field]: value },
        );
        assert.equal(response.status, 400, JSON.stringify({ field, value }));
        assert.equal(
          await persistence.participations.findByEventAndUser(id, bobId),
          null,
        );
      }
    }
  });

  it("сценарий 3: свободная запись, состав, публичные имена и повтор после отмены", async () => {
    const id = await event();
    const joined = await call("POST", `/events/${id}/participation`, bob, {
      message: "До встречи",
    });
    assert.equal(joined.status, 201);
    assert.equal(record(joined.body).status, "confirmed");
    const pid = record(joined.body).id;
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      409,
    );
    const roster = await call("GET", `/events/${id}/participations`, owner);
    assert.equal(roster.status, 200);
    assert.equal(items(roster.body)[0].message, "До встречи");
    assert.deepEqual(items(roster.body)[0].user, {
      id: bobId,
      name: "bob.b22",
    });
    const publicList = await call("GET", `/events/${id}/participants`);
    assert.deepEqual(publicList.body, [
      { id: bobId, name: "bob.b22", teamId: null, roleSlotId: null },
    ]);
    assert.equal(
      (await call("GET", `/events/${id}/participations`, carol)).status,
      403,
    );
    const mine = await call(
      "GET",
      "/me/participations?status=confirmed&scope=upcoming&limit=1",
      bob,
    );
    assert.equal(mine.status, 200);
    assert.equal(items(mine.body)[0].id, pid);
    assert.equal(record(items(mine.body)[0].event).id, id);
    assert.equal(
      (await call("DELETE", `/events/${id}/participation`, bob)).status,
      204,
    );
    assert.deepEqual(
      (await call("GET", `/events/${id}/participants`)).body,
      [],
    );
    const rejoined = await call("POST", `/events/${id}/participation`, bob, {});
    assert.equal(rejoined.status, 201);
    assert.equal(record(rejoined.body).id, pid);
    assert.equal(record(rejoined.body).message, null);
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) => n.payload?.eventId === id,
      ).length,
      0,
    );
  });

  it("TC-12/13: принятие, отмена и повторная заявка обновляют состав и места команды", async () => {
    const participant = await account("tc12.b22");
    await persistence.profiles.saveInterest(participant.id, 1, {
      level: SkillLevel.Beginner,
      roleCodes: [],
    });
    const id = await event(RegistrationMode.Application, 22, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 11,
    });
    const teamId = (await persistence.events.findById(id))!.teams[0].id;
    const joined = await call(
      "POST",
      `/events/${id}/participation`,
      participant.token,
      { teamId },
    );
    assert.equal(joined.status, 201);
    assert.equal(record(joined.body).status, "pending");
    const pid = Number(record(joined.body).id);
    const pendingRoster = await call(
      "GET",
      `/events/${id}/participations?status=pending`,
      owner,
    );
    assert.equal(record(pendingRoster.body).total, 1);
    assert.equal(items(pendingRoster.body)[0].level, SkillLevel.Beginner);

    const checkPlaces = async (count: number, pending: number) => {
      const card = record(
        (await call("GET", `/events/${id}`, participant.token)).body,
      );
      assert.equal(card.participantsCount, count);
      assert.equal(card.spotsLeft, 22 - count);
      assert.ok(Array.isArray(card.teams));
      assert.equal(
        card.teams.map(record).find((team) => team.id === teamId)!.taken,
        count,
      );
      const own = await call("POST", "/events/query-own", owner, {
        id,
        page: 1,
        limit: 1,
      });
      assert.equal(items(own.body)[0].participantsCount, count);
      assert.equal(items(own.body)[0].pendingCount, pending);
      const roster = await call(
        "GET",
        `/events/${id}/participations?status=confirmed`,
        owner,
      );
      assert.equal(record(roster.body).total, count);
      if (count) {
        assert.deepEqual(items(roster.body)[0].user, {
          id: participant.id,
          name: "tc12.b22",
        });
        assert.equal(items(roster.body)[0].level, SkillLevel.Beginner);
      }
      const publicRoster = await call("GET", `/events/${id}/participants`);
      assert.ok(Array.isArray(publicRoster.body));
      assert.equal(publicRoster.body.length, count);
      return record(card.myParticipation);
    };

    await checkPlaces(0, 1);
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${pid}/approve`,
          owner,
          {},
        )
      ).status,
      200,
    );
    assert.equal((await checkPlaces(1, 0)).status, "confirmed");
    assert.equal(
      (await call("DELETE", `/events/${id}/participation`, participant.token))
        .status,
      204,
    );
    assert.equal((await checkPlaces(0, 0)).status, "cancelled");
    const rejoined = await call(
      "POST",
      `/events/${id}/participation`,
      participant.token,
      { teamId },
    );
    assert.equal(rejoined.status, 201);
    assert.equal(record(rejoined.body).id, pid);
    assert.equal((await checkPlaces(0, 1)).status, "pending");
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${pid}/approve`,
          owner,
          {},
        )
      ).status,
      200,
    );
    assert.equal((await checkPlaces(1, 0)).status, "confirmed");
  });

  it("сценарий 4: заявка не занимает место, решение с причиной и защита чужого pid", async () => {
    const id = await event(RegistrationMode.Application, 1);
    const pending = await call("POST", `/events/${id}/participation`, bob, {
      message: "Приду",
      answer: "Да",
    });
    assert.equal(pending.status, 201);
    assert.equal(record(pending.body).status, "pending");
    const pid = Number(record(pending.body).id);
    const second = await call("POST", `/events/${id}/participation`, carol, {});
    const secondId = Number(record(second.body).id);
    assert.equal(second.status, 201);
    assert.deepEqual(
      (await call("GET", `/events/${id}/participants`)).body,
      [],
    );
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${pid}/approve`,
          carol,
          {},
        )
      ).status,
      403,
    );
    const other = await event(RegistrationMode.Application);
    assert.equal(
      (
        await call(
          "POST",
          `/events/${other}/participations/${pid}/approve`,
          owner,
          {},
        )
      ).status,
      404,
    );
    const approved = await call(
      "POST",
      `/events/${id}/participations/${pid}/approve`,
      owner,
      {},
    );
    assert.equal(approved.status, 200);
    assert.equal(record(approved.body).status, "confirmed");
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${secondId}/approve`,
          owner,
          {},
        )
      ).status,
      409,
    );
    const rejected = await call(
      "POST",
      `/events/${id}/participations/${secondId}/reject`,
      owner,
      { reason: "Мест нет" },
    );
    assert.equal(rejected.status, 200);
    assert.equal(record(rejected.body).decisionReason, "Мест нет");
    assert.equal(record(rejected.body).status, "rejected");
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${secondId}/reject`,
          owner,
          {},
        )
      ).status,
      409,
    );
    const again = await call("POST", `/events/${id}/participation`, carol, {});
    assert.equal(again.status, 201);
    assert.equal(record(again.body).decisionReason, null);
    assert.equal(record(again.body).decidedAt, null);
    assert.ok(
      persistence.store.state.notifications.some(
        (n) => n.payload?.eventId === id && n.type === "application_received",
      ),
    );
    assert.ok(
      persistence.store.state.notifications.some(
        (n) =>
          n.payload?.participationId === secondId &&
          n.type === "participation_rejected",
      ),
    );
  });

  it("две записи и два одобрения на последнее место дают ровно один успех", async () => {
    const id = await event(RegistrationMode.Free, 1);
    const responses = await Promise.all(
      [bob, carol].map((token) =>
        call("POST", `/events/${id}/participation`, token, {}),
      ),
    );
    assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    const application = await event(RegistrationMode.Application, 1);
    const pids = await Promise.all(
      [bob, carol].map(async (token) =>
        Number(
          record(
            (
              await call(
                "POST",
                `/events/${application}/participation`,
                token,
                {},
              )
            ).body,
          ).id,
        ),
      ),
    );
    const decisions = await Promise.all(
      pids.map((pid) =>
        call(
          "POST",
          `/events/${application}/participations/${pid}/approve`,
          owner,
          {},
        ),
      ),
    );
    assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
  });

  it("отказывает гостю, организации, админу, автору и проверяет DTO/ID", async () => {
    const id = await event();
    assert.equal(
      (await call("POST", `/events/${id}/participation`, undefined, {})).status,
      401,
    );
    for (const token of [owner, admin, organization]) {
      assert.equal(
        (await call("POST", `/events/${id}/participation`, token, {})).status,
        403,
      );
    }
    for (const body of [
      { teamId: 1 },
      { roleSlotId: 1 },
      { message: "x".repeat(501) },
      { answer: null },
      { userId: bobId },
    ]) {
      assert.equal(
        (await call("POST", `/events/${id}/participation`, bob, body)).status,
        400,
      );
    }
    assert.equal(
      (await call("POST", "/events/bad/participation", bob, {})).status,
      404,
    );
    assert.equal(
      (await call("GET", "/me/participations?scope=wrong", bob)).status,
      400,
    );
    assert.equal(
      (await call("GET", `/events/${id}/participations?limit=101`, owner))
        .status,
      400,
    );
    assert.equal(
      (await call("GET", "/me/participations", organization)).status,
      403,
    );
    assert.equal(
      (await call("GET", `/events/${id}`, "not-a-token")).status,
      401,
    );
  });

  it("непубличное — 404, отменённое/закрытое — 409; моя история содержит причины", async () => {
    const id = await event();
    await call("POST", `/events/${id}/participation`, bob, {});
    const original = (await persistence.events.findById(id))!;
    await persistence.events.mutate(
      id,
      original.organizerUserId,
      1,
      (current) => ({
        ...current,
        status: EventStatus.Unpublished,
        moderationReason: "Нарушение правил",
      }),
    );
    assert.equal(
      (await call("POST", `/events/${id}/participation`, carol, {})).status,
      404,
    );
    assert.equal((await call("GET", `/events/${id}/participants`)).status, 404);
    const mine = await call("GET", "/me/participations?status=confirmed", bob);
    assert.ok(
      items(mine.body).some(
        (p) =>
          record(p.event).id === id &&
          record(p.event).moderationReason === "Нарушение правил",
      ),
    );
    const cancelled = await event();
    await call("POST", `/events/${cancelled}/participation`, bob, {});
    assert.equal(
      (
        await call(
          "POST",
          `/events/${cancelled}/cancel`,
          owner,
          { reason: "Дождь" },
          '"1"',
        )
      ).status,
      200,
    );
    assert.equal(
      (await call("POST", `/events/${cancelled}/participation`, carol, {}))
        .status,
      409,
    );
    assert.ok(
      items((await call("GET", "/me/participations", bob)).body).some(
        (p) =>
          record(p.event).id === cancelled &&
          record(p.event).cancelReason === "Дождь",
      ),
    );
    const past = await event();
    await call("POST", `/events/${past}/participation`, bob, {});
    Object.assign(
      persistence.store.state.events.find((e) => e.id === past)!,
      {
        startsAt: new Date(Date.now() - 7200000),
        endsAt: new Date(Date.now() - 3600000),
      },
    );
    assert.equal(
      (await call("POST", `/events/${past}/participation`, carol, {})).status,
      409,
    );
    assert.equal(
      (await call("DELETE", `/events/${past}/participation`, bob)).status,
      409,
    );
    assert.ok(
      items(
        (await call("GET", "/me/participations?scope=past", bob)).body,
      ).some((p) => record(p.event).id === past),
    );
  });

  it("сбой уведомлений откатывает заявку; отозванный JWT не становится гостем", async () => {
    const id = await event(RegistrationMode.Application);
    const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
    const notify = port.notify;
    port.notify = async (tx, input) => {
      await notify.call(port, tx, input);
      throw new Error("Недоступен канал уведомлений");
    };
    try {
      assert.equal(
        (await call("POST", `/events/${id}/participation`, bob, {})).status,
        500,
      );
      assert.equal(
        await persistence.participations.findByEventAndUser(id, bobId),
        null,
      );
      assert.equal(
        persistence.store.state.notifications.filter(
          (n) => n.payload?.eventId === id,
        ).length,
        0,
      );
    } finally {
      port.notify = notify;
    }
    const revoked = (await account("revoked.b22")).token;
    assert.equal((await call("POST", "/logout", revoked, {})).status, 204);
    assert.equal((await call("GET", `/events/${id}`, revoked)).status, 401);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, revoked, {})).status,
      401,
    );
  });

  it("C4.1: сбой уведомления откатывает бан, исключение и созданное уведомление", async () => {
    const id = await event();
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(joined.body).id);
    const before = structuredClone(persistence.store.state.notifications);
    const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
    const notify = port.notify;
    port.notify = async (tx, input) => {
      await notify.call(port, tx, input);
      throw new Error("Ошибка уведомления об исключении");
    };
    try {
      assert.equal(
        (
          await call("PUT", `/events/${id}/bans/${bobId}`, owner, {
            reason: "Нарушение правил",
          })
        ).status,
        500,
      );
      assert.equal(await persistence.eventBans.find(id, bobId), null);
      assert.equal(
        (await persistence.participations.findById(pid))!.status,
        "confirmed",
      );
      assert.deepEqual(persistence.store.state.notifications, before);
    } finally {
      port.notify = notify;
    }
  });

  it("C4.1: заявки и решения адресованы нужному пользователю с причиной и ссылкой", async () => {
    const id = await event(RegistrationMode.Application);
    const pending = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(pending.body).id);
    const received = persistence.store.state.notifications.filter(
      (n) => n.payload?.eventId === id,
    );
    assert.equal(received.length, 1);
    assert.equal(
      received[0].userId,
      persistence.store.state.events.find((e) => e.id === id)!.organizerUserId,
    );
    assert.equal(received[0].type, "application_received");
    assert.equal(received[0].link, `/my-events/${id}`);
    assert.deepEqual(received[0].payload, {
      eventId: id,
      participationId: pid,
    });
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${pid}/approve`,
          owner,
          {},
        )
      ).status,
      200,
    );
    const confirmed = persistence.store.state.notifications.find(
      (n) => n.payload?.eventId === id && n.type === "participation_confirmed",
    )!;
    assert.equal(confirmed.userId, bobId);
    assert.equal(confirmed.link, `/events/${id}`);
    assert.deepEqual(confirmed.payload, { eventId: id, participationId: pid });
    const second = await call("POST", `/events/${id}/participation`, carol, {});
    const secondId = Number(record(second.body).id);
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/participations/${secondId}/reject`,
          owner,
          { reason: "Нет опыта" },
        )
      ).status,
      200,
    );
    const rejected = persistence.store.state.notifications.find(
      (n) => n.payload?.eventId === id && n.type === "participation_rejected",
    )!;
    assert.equal(
      rejected.userId,
      (await persistence.participations.findById(secondId))!.userId,
    );
    assert.equal(rejected.link, `/events/${id}`);
    assert.match(rejected.body, /Нет опыта/);
  });

  it("C4.1: заявка на мероприятие организации уведомляет её аккаунт", async () => {
    const organizer = await account(
      "notification-organization",
      UserRole.Organization,
    );
    const profile = await persistence.organizations.create({
      accountId: organizer.id,
      name: "Спорт вместе",
      description: "Тренировки",
      city: "Москва",
      contactEmail: null,
      contactPhone: null,
      website: null,
      sportIds: [1],
    });
    await persistence.organizations.update(profile.id, {
      status: OrganizationStatus.Approved,
    });
    const created = await call("POST", "/events", organizer.token, {
      sportId: 1,
      title: "Тренировка организации",
      description: "Бесплатно",
      location: "Москва",
      latitude: 55.75,
      longitude: 37.61,
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      registrationMode: RegistrationMode.Application,
    });
    assert.equal(created.status, 201);
    const id = Number(record(created.body).id);
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    const rows = persistence.store.state.notifications.filter(
      (n) => n.payload?.eventId === id,
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].userId, organizer.id);
    assert.equal(rows[0].type, "application_received");
    assert.equal(rows[0].link, `/my-events/${id}`);
  });

  it("C4.1: ошибка уведомления откатывает оба решения и уже созданные уведомления", async () => {
    for (const action of ["approve", "reject"]) {
      const id = await event(RegistrationMode.Application);
      const pending = await call(
        "POST",
        `/events/${id}/participation`,
        bob,
        {},
      );
      const pid = Number(record(pending.body).id);
      const before = structuredClone(persistence.store.state.notifications);
      const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
      const notify = port.notify;
      port.notify = async (tx, input) => {
        await notify.call(port, tx, input);
        throw new Error("Откат после уведомления");
      };
      try {
        assert.equal(
          (
            await call(
              "POST",
              `/events/${id}/participations/${pid}/${action}`,
              owner,
              { reason: "Причина" },
            )
          ).status,
          500,
        );
        assert.equal(
          (await persistence.participations.findById(pid))!.status,
          "pending",
        );
        assert.deepEqual(persistence.store.state.notifications, before);
      } finally {
        port.notify = notify;
      }
    }
  });

  it("C4.1: изменение и отмена уведомляют confirmed и pending, исключают неактивных и инициатора", async () => {
    const id = await event(RegistrationMode.Application);
    const pending = await call("POST", `/events/${id}/participation`, bob, {});
    await call(
      "POST",
      `/events/${id}/participations/${record(pending.body).id}/approve`,
      owner,
      {},
    );
    const carolPending = await call(
      "POST",
      `/events/${id}/participation`,
      carol,
      {},
    );
    const carolId = (await persistence.participations.findById(
      Number(record(carolPending.body).id),
    ))!.userId;
    const sample = (await persistence.participations.findById(
      Number(record(pending.body).id),
    ))!;
    const ownerId = persistence.store.state.events.find(
      (e) => e.id === id,
    )!.organizerUserId;
    for (const [userId, status] of [
      [ownerId, "confirmed"],
      [9991, "cancelled"],
      [9992, "rejected"],
      [9993, "removed"],
      [9994, "waitlisted"],
    ] as const) {
      await persistence.participations.create({
        ...sample,
        userId,
        status: status as typeof sample.status,
      });
    }
    const version = (await persistence.events.findById(id))!.version;
    assert.equal(
      (
        await call(
          "PATCH",
          `/events/${id}`,
          owner,
          { location: "Новый парк" },
          `"${version}"`,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/cancel`,
          owner,
          { reason: "Дождь" },
          `"${version + 1}"`,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "POST",
          `/events/${id}/cancel`,
          owner,
          {},
          `"${version + 2}"`,
        )
      ).status,
      200,
    );
    for (const type of ["event_changed", "event_cancelled"]) {
      const rows = persistence.store.state.notifications.filter(
        (n) => n.payload?.eventId === id && n.type === type,
      );
      assert.deepEqual(
        rows.map((n) => n.userId).sort((a, b) => a - b),
        [bobId, carolId].sort((a, b) => a - b),
      );
      for (const row of rows) {
        assert.equal(row.link, `/events/${id}`);
        assert.deepEqual(row.payload, { eventId: id });
        if (type === "event_cancelled") assert.match(row.body, /Дождь/);
      }
    }
  });

  it("C4.1: ошибка уведомления откатывает PATCH и отмену вместе с версией", async () => {
    for (const method of ["PATCH", "POST"]) {
      const id = await event();
      await call("POST", `/events/${id}/participation`, bob, {});
      const before = await persistence.events.findById(id);
      const notificationsBefore = structuredClone(
        persistence.store.state.notifications,
      );
      const port = app.get<NotificationsPort>(NOTIFICATIONS_PORT);
      const notify = port.notify;
      port.notify = async (tx, input) => {
        await notify.call(port, tx, input);
        throw new Error("Откат уведомлений");
      };
      try {
        const path =
          method === "PATCH" ? `/events/${id}` : `/events/${id}/cancel`;
        const body =
          method === "PATCH" ? { title: "Не сохранится" } : { reason: "Дождь" };
        assert.equal(
          (await call(method, path, owner, body, '"1"')).status,
          500,
        );
        assert.deepEqual(await persistence.events.findById(id), before);
        assert.deepEqual(
          persistence.store.state.notifications,
          notificationsBefore,
        );
      } finally {
        port.notify = notify;
      }
    }
  });

  it("C4.1: уведомляет все страницы участников", async () => {
    const id = await event();
    const joined = await call("POST", `/events/${id}/participation`, bob, {});
    const sample = (await persistence.participations.findById(
      Number(record(joined.body).id),
    ))!;
    for (let index = 0; index < 205; index += 1) {
      const user = await persistence.users.create({
        login: `audience-${id}-${index}`,
        name: "Участник",
        passwordHash: "test-only-hash",
        role: UserRole.User,
      });
      await persistence.participations.create({ ...sample, userId: user.id });
    }
    assert.equal(
      (
        await call(
          "PATCH",
          `/events/${id}`,
          owner,
          { conditions: "Берите воду" },
          '"1"',
        )
      ).status,
      200,
    );
    const rows = persistence.store.state.notifications.filter(
      (n) => n.payload?.eventId === id && n.type === "event_changed",
    );
    assert.equal(rows.length, 206);
    assert.equal(new Set(rows.map((n) => n.userId)).size, 206);
  });

  it("B1-интеграция: закрытая информация только автору/confirmed, поздний вход до окончания", async () => {
    const id = await event(RegistrationMode.Application, null, {
      privateInfo: "https://private.example/meet",
    });
    const pending = await call("POST", `/events/${id}/participation`, bob, {});
    const pid = Number(record(pending.body).id);
    assert.equal(
      record((await call("GET", `/events/${id}`)).body).privateInfo,
      null,
    );
    assert.equal(
      record((await call("GET", `/events/${id}`, bob)).body).privateInfo,
      null,
    );
    assert.equal(
      record((await call("GET", `/events/${id}`, owner)).body).privateInfo,
      "https://private.example/meet",
    );
    await call(
      "POST",
      `/events/${id}/participations/${pid}/approve`,
      owner,
      {},
    );
    const card = record((await call("GET", `/events/${id}`, bob)).body);
    assert.equal(card.privateInfo, "https://private.example/meet");
    const privateResponse = await call("GET", `/events/${id}`, bob);
    assert.equal(privateResponse.cacheControl, "private, no-store");
    assert.equal(privateResponse.vary, "Authorization");
    assert.equal(record(card.myParticipation).status, "confirmed");
    assert.equal(card.participantsCount, 1);
    assert.equal(
      JSON.stringify((await call("GET", "/events")).body).includes(
        "private.example",
      ),
      false,
    );
    await call("DELETE", `/events/${id}/participation`, bob);
    assert.equal(
      record((await call("GET", `/events/${id}`, bob)).body).privateInfo,
      null,
    );
    const late = await event(RegistrationMode.Free, null, {
      allowLateJoin: true,
    });
    Object.assign(
      persistence.store.state.events.find((e) => e.id === late)!,
      {
        startsAt: new Date(Date.now() - 1000),
        endsAt: new Date(Date.now() + 60000),
      },
    );
    assert.equal(
      record((await call("GET", `/events/${late}`)).body).joinState,
      "started_late_join_open",
    );
    assert.equal(
      (await call("POST", `/events/${late}/participation`, carol, {})).status,
      201,
    );
    persistence.store.state.events.find((e) => e.id === late)!.endsAt =
      new Date(Date.now() - 1);
    assert.equal(
      (await call("POST", `/events/${late}/participation`, bob, {})).status,
      409,
    );
  });

  it("B7: при полном составе запись уходит в очередь и переводится при отмене", async () => {
    const id = await event(RegistrationMode.Free, 1, { waitlistEnabled: true });
    const bobJoin = await call("POST", `/events/${id}/participation`, bob, {});
    assert.equal(bobJoin.status, 201);
    assert.equal(record(bobJoin.body).waitlistPosition, null);
    const carolJoin = await call(
      "POST",
      `/events/${id}/participation`,
      carol,
      {},
    );
    assert.equal(carolJoin.status, 201);
    assert.equal(record(carolJoin.body).status, "waitlisted");
    assert.equal(record(carolJoin.body).waitlistPosition, 1);
    const dave = await account("dave.b7");
    const daveJoin = await call(
      "POST",
      `/events/${id}/participation`,
      dave.token,
      {},
    );
    assert.equal(record(daveJoin.body).status, "waitlisted");
    assert.equal(record(daveJoin.body).waitlistPosition, 2);
    const card = record((await call("GET", `/events/${id}`, carol)).body);
    assert.equal(record(card.myParticipation).status, "waitlisted");
    assert.equal(card.participantsCount, 1);
    assert.equal(
      (await call("DELETE", `/events/${id}/participation`, bob)).status,
      204,
    );
    const after = record((await call("GET", `/events/${id}`, carol)).body);
    assert.equal(record(after.myParticipation).status, "confirmed");
    assert.equal(after.participantsCount, 1);
    const left = record((await call("GET", `/events/${id}`, dave.token)).body);
    assert.equal(record(left.myParticipation).waitlistPosition, 1);
    const notified = persistence.store.state.notifications.filter(
      (n) => n.type === "waitlist_promoted" && n.payload?.eventId === id,
    );
    assert.equal(notified.length, 1);
    assert.equal(
      notified[0].payload?.participationId,
      record(carolJoin.body).id,
    );
  });

  it("TC-42: очередь без роли не занимает зарезервированное место и ждёт подходящего", async () => {
    const id = await event(RegistrationMode.Free, 2, {
      waitlistEnabled: true,
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 2,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    assert.equal(
      (await call("POST", `/events/${id}/participation`, bob, {})).status,
      201,
    );
    const queued = await call("POST", `/events/${id}/participation`, carol, {});
    assert.equal(queued.status, 201);
    assert.equal(record(queued.body).status, "waitlisted");
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    const keeper = await account("keeper.tc42");
    const joined = await call(
      "POST",
      `/events/${id}/participation`,
      keeper.token,
      {
        roleSlotId: stored.roleSlots[0]!.id,
      },
    );
    assert.equal(record(joined.body).status, "confirmed");
    await call("DELETE", `/events/${id}/participation`, bob);
    const promoted = record((await call("GET", `/events/${id}`, carol)).body);
    assert.equal(record(promoted.myParticipation).status, "confirmed");
    assert.equal(record(promoted.myParticipation).roleSlotId, null);
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) =>
          n.type === "waitlist_promoted" &&
          n.payload?.participationId === record(queued.body).id,
      ).length,
      1,
    );
  });

  it("B7: очередь учитывает роль — место достаётся первому подходящему", async () => {
    const id = await event(RegistrationMode.Free, 2, {
      waitlistEnabled: true,
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 2,
      roles: [
        { code: "goalkeeper", name: "Вратарь", defaultCount: 1 },
        { code: "defender", name: "Защитник", defaultCount: 1 },
      ],
    });
    const stored = (await persistence.events.findById(id))!;
    const [keeperSlot, defenderSlot] = stored.roleSlots;
    await call("POST", `/events/${id}/participation`, bob, {
      roleSlotId: keeperSlot.id,
    });
    const carolJoin = await call("POST", `/events/${id}/participation`, carol, {
      roleSlotId: defenderSlot.id,
    });
    assert.equal(carolJoin.status, 201);
    const dave = await account("dave.b7-role");
    const eve = await account("eve.b7-role");
    const daveJoin = await call(
      "POST",
      `/events/${id}/participation`,
      dave.token,
      {
        roleSlotId: keeperSlot.id,
      },
    );
    assert.equal(record(daveJoin.body).status, "waitlisted");
    const eveJoin = await call(
      "POST",
      `/events/${id}/participation`,
      eve.token,
      {
        roleSlotId: defenderSlot.id,
      },
    );
    assert.equal(record(eveJoin.body).status, "waitlisted");
    await call("DELETE", `/events/${id}/participation`, carol);
    let queue = items(
      (
        await call(
          "GET",
          `/events/${id}/participations?status=waitlisted`,
          owner,
        )
      ).body,
    );
    assert.deepEqual(
      queue.map((p) => p.id),
      [record(daveJoin.body).id],
    );
    assert.equal(
      record(
        record((await call("GET", `/events/${id}`, eve.token)).body)
          .myParticipation,
      ).status,
      "confirmed",
    );
    await call("DELETE", `/events/${id}/participation`, bob);
    queue = items(
      (
        await call(
          "GET",
          `/events/${id}/participations?status=waitlisted`,
          owner,
        )
      ).body,
    );
    assert.equal(queue.length, 0);
    assert.equal(
      record(
        record((await call("GET", `/events/${id}`, dave.token)).body)
          .myParticipation,
      ).status,
      "confirmed",
    );
  });

  it("B7: отклонение заявки не продвигает очередь, без флага остаётся 409", async () => {
    const id = await event(RegistrationMode.Free, 1, {
      waitlistEnabled: false,
    });
    await call("POST", `/events/${id}/participation`, bob, {});
    assert.equal(
      (await call("POST", `/events/${id}/participation`, carol, {})).status,
      409,
    );
    const app = await event(RegistrationMode.Application, 1, {
      waitlistEnabled: true,
    });
    const bobRequest = await call(
      "POST",
      `/events/${app}/participation`,
      bob,
      {},
    );
    assert.equal(record(bobRequest.body).status, "pending");
    const carolRequest = await call(
      "POST",
      `/events/${app}/participation`,
      carol,
      {},
    );
    assert.equal(record(carolRequest.body).status, "pending");
    await call(
      "POST",
      `/events/${app}/participations/${record(bobRequest.body).id}/approve`,
      owner,
      {},
    );
    assert.equal(
      (
        await call(
          "POST",
          `/events/${app}/participations/${record(carolRequest.body).id}/approve`,
          owner,
          {},
        )
      ).status,
      409,
    );
    await call(
      "POST",
      `/events/${app}/participations/${record(carolRequest.body).id}/reject`,
      owner,
      { reason: "Мест закончились" },
    );
    assert.equal(
      record(
        record((await call("GET", `/events/${app}`, carol)).body)
          .myParticipation,
      ).status,
      "rejected",
    );
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) =>
          n.type === "waitlist_promoted" &&
          [id, app].includes(Number(n.payload?.eventId)),
      ).length,
      0,
    );
  });
});
