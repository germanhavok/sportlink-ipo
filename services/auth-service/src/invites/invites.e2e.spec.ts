import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { hashPassword } from "../auth/crypto";
import { EventsModule } from "../events/events.module";
import { EventStatus } from "../events/activity-format";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { CLOCK } from "../common/clock";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { UserRole } from "../users/user-role.enum";
import { InvitesModule } from "./invites.module";

function record(value: unknown): Record<string, unknown> {
  assert.ok(
    value !== null && typeof value === "object" && !Array.isArray(value),
  );
  return value as Record<string, unknown>;
}

describe("B6: приглашения через HTTP, JWT и транзакционное хранилище без БД", () => {
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  let app: INestApplication;
  let base: string;
  let owner: string;
  let alice: string;
  let bob: string;
  let admin: string;
  let organization: string;
  let aliceId: number;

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
    maxParticipants: number | null = null,
    extra: Record<string, unknown> = {},
  ) {
    const response = await call("POST", "/events", owner, {
      sportId: 1,
      title: "Встреча по приглашению",
      description: "Бесплатная встреча",
      location: "Парк",
      latitude: 55.75,
      longitude: 37.61,
      registrationMode: "application",
      maxParticipants,
      startsAt: new Date(clock.now().getTime() + 86400000).toISOString(),
      endsAt: new Date(clock.now().getTime() + 90000000).toISOString(),
      privateInfo: "secret-meeting-link",
      ...extra,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return Number(record(response.body).id);
  }

  async function invite(id: number, body: Record<string, unknown> = {}) {
    const response = await call("POST", `/events/${id}/invites`, owner, body);
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return record(response.body);
  }

  async function list(id: number) {
    const response = await call("GET", `/events/${id}/invites`, owner);
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(response.body));
    return response.body.map(record);
  }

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
        InvitesModule,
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
    base = await app.getUrl();
    owner = (await account("owner.b6")).token;
    const user = await account("alice.b6");
    alice = user.token;
    aliceId = user.id;
    bob = (await account("bob.b6")).token;
    admin = (await account("admin.b6", UserRole.Admin)).token;
    organization = (await account("org.b6", UserRole.Organization)).token;
  });
  after(async () => {
    await app?.close();
  });

  it("ссылка подтверждает без заявки, привязана к участию и не раскрывает закрытые сведения в превью", async () => {
    const id = await event();
    const link = await invite(id, { label: "Для вратаря" });
    assert.match(String(link.token), /^[A-Za-z0-9_-]{43}$/);
    assert.equal(Buffer.from(String(link.token), "base64url").length, 32);
    assert.equal(link.url, `/invite/${link.token}`);
    assert.equal(link.maxUses, 1);
    assert.equal(link.state, "active");
    const preview = await call("GET", `/invites/${link.token}`);
    assert.equal(preview.status, 200);
    assert.equal(preview.cache, "no-store");
    assert.equal(record(preview.body).valid, true);
    assert.equal(record(preview.body).label, "Для вратаря");
    assert.equal(
      JSON.stringify(preview.body).includes("secret-meeting-link"),
      false,
    );
    const accepted = await call(
      "POST",
      `/invites/${link.token}/accept`,
      alice,
      { firstTime: true, meetRequest: true },
    );
    assert.equal(accepted.status, 200);
    assert.equal(record(accepted.body).status, "confirmed");
    const stored = await persistence.participations.findByEventAndUser(
      id,
      aliceId,
    );
    assert.equal(stored?.inviteId, link.id);
    assert.equal(stored?.firstTime, true);
    assert.equal(stored?.meetRequest, true);
    assert.equal(
      record((await call("GET", `/events/${id}`, alice)).body).privateInfo,
      "secret-meeting-link",
    );
    assert.equal((await list(id))[0].usedCount, 1);
    assert.equal((await list(id))[0].state, "exhausted");
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, bob, {})).status,
      409,
    );
    assert.equal(
      record((await call("GET", `/invites/${link.token}`)).body).valid,
      false,
    );
  });

  it("управляет только автор; принять может только user, но не сам автор", async () => {
    const id = await event();
    const link = await invite(id);
    for (const token of [alice, admin, organization]) {
      assert.equal(
        (await call("POST", `/events/${id}/invites`, token, {})).status,
        403,
      );
      assert.equal(
        (await call("GET", `/events/${id}/invites`, token)).status,
        403,
      );
      assert.equal(
        (await call("DELETE", `/events/${id}/invites/${link.id}`, token))
          .status,
        403,
      );
    }
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, undefined, {}))
        .status,
      401,
    );
    for (const token of [owner, admin, organization])
      assert.equal(
        (await call("POST", `/invites/${link.token}/accept`, token, {})).status,
        403,
      );
    assert.equal((await call("GET", `/events/${id}/invites`)).status, 401);
    const other = await event();
    assert.equal(
      (await call("DELETE", `/events/${other}/invites/${link.id}`, owner))
        .status,
      404,
    );
    assert.equal((await list(id))[0].usedCount, 0);
  });

  it("B4: привязка к роли определяет команду, превью показывает квоты, лимит не расходует ссылку", async () => {
    const id = await event(10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const slot = stored.roleSlots[0];
    const link = await invite(id, { roleSlotId: slot.id, maxUses: 3 });
    assert.equal(link.teamId, slot.teamId);
    assert.equal(link.roleSlotId, slot.id);
    const preview = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(preview.valid, true);
    assert.equal(record(preview.team).id, slot.teamId);
    assert.equal(record(preview.roleSlot).taken, 0);
    assert.equal(record(preview.roleSlot).capacity, 1);
    assert.equal(
      JSON.stringify(preview).includes("secret-meeting-link"),
      false,
    );
    const accepted = await call(
      "POST",
      `/invites/${link.token}/accept`,
      alice,
      {},
    );
    assert.equal(accepted.status, 200);
    assert.equal(record(accepted.body).teamId, slot.teamId);
    assert.equal(record(accepted.body).roleSlotId, slot.id);
    const full = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(full.valid, false);
    assert.equal(full.invalidReason, "Мест нет");
    assert.equal(record(full.roleSlot).taken, 1);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, bob, {})).status,
      409,
    );
    assert.equal((await list(id))[0].usedCount, 1);
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    const another = await invite(id, {
      teamId: slot.teamId,
      roleSlotId: slot.id,
    });
    assert.equal(
      (await call("POST", `/invites/${another.token}/accept`, bob, {})).status,
      409,
    );
    assert.equal(
      (await list(id)).find((item) => item.id === another.id)?.usedCount,
      0,
    );
  });

  it("B4: чужие команды/роли и роль другой команды отклоняются при создании", async () => {
    const extra = {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    };
    const id = await event(10, extra);
    const otherId = await event(10, extra);
    const stored = (await persistence.events.findById(id))!;
    const other = (await persistence.events.findById(otherId))!;
    for (const body of [
      { teamId: other.teams[0].id },
      { roleSlotId: other.roleSlots[0].id },
      { teamId: stored.teams[1].id, roleSlotId: stored.roleSlots[0].id },
    ]) {
      assert.equal(
        (await call("POST", `/events/${id}/invites`, owner, body)).status,
        400,
      );
    }
    assert.equal((await list(id)).length, 0);
  });

  it("B4: приглашение и обычная запись конкурируют за последний слот роли", async () => {
    const id = await event(10, {
      registrationMode: "free",
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const roleSlotId = stored.roleSlots[0].id;
    const link = await invite(id, { roleSlotId, maxUses: 10 });
    const responses = await Promise.all([
      call("POST", `/invites/${link.token}/accept`, alice, {}),
      call("POST", `/events/${id}/participation`, bob, { roleSlotId }),
    ]);
    assert.deepEqual(
      responses.map((r) => r.status).sort(),
      responses[0].status === 200 ? [200, 409] : [201, 409],
    );
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    assert.equal(
      (await list(id))[0].usedCount,
      responses[0].status === 200 ? 1 : 0,
    );
  });

  it("B4: лимит команды действует отдельно от общего лимита, отмена освобождает место", async () => {
    const id = await event(10, {
      registrationMode: "free",
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 1,
    });
    const stored = (await persistence.events.findById(id))!;
    const teamId = stored.teams[0].id;
    const link = await invite(id, { teamId, maxUses: 10 });
    const responses = await Promise.all([
      call("POST", `/invites/${link.token}/accept`, alice, {}),
      call("POST", `/events/${id}/participation`, bob, { teamId }),
    ]);
    assert.deepEqual(
      responses.map((r) => r.status).sort(),
      responses[0].status === 200 ? [200, 409] : [201, 409],
    );
    const full = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(full.valid, false);
    assert.equal(record(full.team).taken, 1);
    const winner = responses[0].status === 200 ? alice : bob;
    const loser = winner === alice ? bob : alice;
    const usesBefore = Number((await list(id))[0].usedCount);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, loser, {})).status,
      409,
    );
    assert.equal((await list(id))[0].usedCount, usesBefore);
    assert.equal(
      (await call("DELETE", `/events/${id}/participation`, winner)).status,
      204,
    );
    assert.equal(
      record((await call("GET", `/invites/${link.token}`)).body).valid,
      true,
    );
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, loser, {})).status,
      200,
    );
  });

  it("B4: ссылка без привязки выбирает команду при принятии, не при создании", async () => {
    const id = await event(10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 2,
    });
    const stored = (await persistence.events.findById(id))!;
    const teams = stored.teams.sort((a, b) => a.id - b.id);
    const link = await invite(id, { maxUses: 10 });
    assert.equal(link.teamId, null);
    assert.equal(link.roleSlotId, null);
    const first = await call(
      "POST",
      `/invites/${link.token}/accept`,
      alice,
      {},
    );
    assert.equal(first.status, 200);
    assert.equal(record(first.body).teamId, teams[0].id);
    const second = await call("POST", `/invites/${link.token}/accept`, bob, {});
    assert.equal(second.status, 200);
    assert.equal(record(second.body).teamId, teams[1].id);
    const preview = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(preview.team, null);
    assert.equal((await list(id))[0].teamId, null);
  });

  it("B4: ссылка без роли не занимает зарезервированное место, роль без команды поддерживается", async () => {
    const id = await event(1, {
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const generic = await invite(id);
    const preview = record(
      (await call("GET", `/invites/${generic.token}`)).body,
    );
    assert.equal(preview.valid, false);
    assert.match(String(preview.invalidReason), /Выберите роль/);
    assert.equal(
      (await call("POST", `/invites/${generic.token}/accept`, alice, {}))
        .status,
      409,
    );
    assert.equal((await list(id))[0].usedCount, 0);
    const bound = await invite(id, { roleSlotId: stored.roleSlots[0].id });
    assert.equal(bound.teamId, null);
    assert.equal(
      (await call("POST", `/invites/${bound.token}/accept`, alice, {})).status,
      200,
    );
  });

  it("B4: пересозданная команда не превращает адресную ссылку в приглашение в любую команду", async () => {
    const id = await event(10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 2,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const link = await invite(id, { roleSlotId: stored.roleSlots[0].id });
    await persistence.events.mutate(
      id,
      stored.organizerUserId,
      stored.version,
      (current) => ({
        ...current,
        teamSize: 4,
      }),
    );
    const preview = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(preview.valid, false);
    assert.match(String(preview.invalidReason), /больше недоступна/);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      409,
    );
    assert.equal((await list(id))[0].usedCount, 0);
    assert.equal(await persistence.participations.countConfirmed(id), 0);
  });

  it("B4: превью команды без ограничения вместимости сохраняет капитана без логина", async () => {
    const id = await event(null, { format: "team" });
    const created = await call("POST", `/events/${id}/teams`, alice, {});
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const teamId = Number(record(created.body).id);
    const link = await invite(id, { teamId });
    const preview = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(preview.valid, true);
    const team = record(preview.team);
    assert.equal(team.capacity, null);
    assert.equal(team.taken, 1);
    assert.deepEqual(team.captain, { id: aliceId, name: "alice.b6" });
    assert.equal(JSON.stringify(preview).includes("passwordHash"), false);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, bob, {})).status,
      200,
    );
  });

  it("проверяет DTO, даты, неизвестные токены и отсутствующие команды/роли", async () => {
    const id = await event();
    for (const body of [
      { maxUses: 0 },
      { maxUses: 101 },
      { maxUses: 1.5 },
      { maxUses: "2" },
      { maxUses: null },
      { label: "x".repeat(101) },
      { label: null },
      { token: "injected" },
      { teamId: 1 },
      { roleSlotId: 1 },
      { expiresAt: "invalid" },
      { expiresAt: "2026-02-30T00:00:00Z" },
      { expiresAt: "2026-10-20T12:00:00" },
      { expiresAt: clock.now().toISOString() },
      { expiresAt: new Date(clock.now().getTime() + 90000001).toISOString() },
    ])
      assert.equal(
        (await call("POST", `/events/${id}/invites`, owner, body)).status,
        400,
        JSON.stringify(body),
      );
    const link = await invite(id, {
      maxUses: 100,
      expiresAt: new Date(clock.now().getTime() + 90000000).toISOString(),
    });
    for (const body of [
      { firstTime: "true" },
      { meetRequest: null },
      { userId: aliceId },
    ])
      assert.equal(
        (await call("POST", `/invites/${link.token}/accept`, alice, body))
          .status,
        400,
      );
    for (const token of ["bad", "x".repeat(43)]) {
      assert.equal((await call("GET", `/invites/${token}`)).status, 404);
      assert.equal(
        (await call("POST", `/invites/${token}/accept`, alice, {})).status,
        404,
      );
    }
  });

  it("отзыв идемпотентен; срок истекает ровно на границе; неуспех не расходует ссылку", async () => {
    const id = await event();
    const revoked = await invite(id);
    assert.equal(
      (await call("DELETE", `/events/${id}/invites/${revoked.id}`, owner))
        .status,
      204,
    );
    const revokedAt = (await list(id))[0].revokedAt;
    clock.advanceSeconds(1);
    assert.equal(
      (await call("DELETE", `/events/${id}/invites/${revoked.id}`, owner))
        .status,
      204,
    );
    assert.equal((await list(id))[0].revokedAt, revokedAt);
    assert.equal(
      (await call("POST", `/invites/${revoked.token}/accept`, alice, {}))
        .status,
      409,
    );
    const expiring = await invite(id, {
      expiresAt: new Date(clock.now().getTime() + 1000).toISOString(),
    });
    clock.advanceSeconds(1);
    const preview = record(
      (await call("GET", `/invites/${expiring.token}`)).body,
    );
    assert.equal(preview.valid, false);
    assert.match(String(preview.invalidReason), /истёк/);
    assert.equal(
      (await call("POST", `/invites/${expiring.token}/accept`, alice, {}))
        .status,
      409,
    );
    assert.ok((await list(id)).every((i) => i.usedCount === 0));
    assert.equal(
      (await list(id)).find((i) => i.id === expiring.id)?.state,
      "expired",
    );
    assert.equal(
      (await list(id)).find((i) => i.id === revoked.id)?.state,
      "revoked",
    );
  });

  it("одна ссылка при одновременном принятии расходуется один раз", async () => {
    const id = await event();
    const link = await invite(id);
    const results = await Promise.all(
      [alice, bob].map((t) =>
        call("POST", `/invites/${link.token}/accept`, t, {}),
      ),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    assert.equal((await list(id))[0].usedCount, 1);
  });

  it("разные ссылки и обычная запись делят последнее место", async () => {
    const id = await event(1, { registrationMode: "free" });
    const link = await invite(id, { maxUses: 10 });
    const results = await Promise.all([
      call("POST", `/invites/${link.token}/accept`, alice, {}),
      call("POST", `/events/${id}/participation`, bob, {}),
    ]);
    assert.deepEqual(
      results.map((r) => r.status).sort(),
      results[0].status === 200 ? [200, 409] : [201, 409],
    );
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    assert.equal(
      (await list(id))[0].usedCount,
      results[0].status === 200 ? 1 : 0,
    );
    const full = record((await call("GET", `/invites/${link.token}`)).body);
    assert.equal(full.valid, false);
    assert.equal(full.invalidReason, "Мест нет");
    const secondId = await event(1);
    const first = await invite(secondId);
    const second = await invite(secondId);
    const separate = await Promise.all([
      call("POST", `/invites/${first.token}/accept`, alice, {}),
      call("POST", `/invites/${second.token}/accept`, bob, {}),
    ]);
    assert.deepEqual(separate.map((r) => r.status).sort(), [200, 409]);
    assert.equal(
      (await list(secondId)).reduce((sum, i) => sum + Number(i.usedCount), 0),
      1,
    );
  });

  it("активную запись не дублирует; cancelled/rejected/removed переоткрывает с прежним id", async () => {
    const id = await event();
    const link = await invite(id, { maxUses: 10 });
    const pending = await call(
      "POST",
      `/events/${id}/participation`,
      alice,
      {},
    );
    const pid = Number(record(pending.body).id);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      409,
    );
    for (const status of [
      ParticipationStatus.Cancelled,
      ParticipationStatus.Rejected,
      ParticipationStatus.Removed,
    ]) {
      await persistence.participations.update(pid, {
        status,
        decisionReason: "Предыдущее решение",
      });
      const response = await call(
        "POST",
        `/invites/${link.token}/accept`,
        alice,
        {},
      );
      assert.equal(response.status, 200);
      assert.equal(record(response.body).id, pid);
      assert.equal(record(response.body).status, "confirmed");
      assert.equal(record(response.body).decisionReason, null);
      assert.equal(
        (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
        409,
      );
    }
    assert.equal((await list(id))[0].usedCount, 3);
  });

  it("отмена и модерация закрывают приглашение; поздний вход работает только до окончания", async () => {
    for (const status of [
      EventStatus.Cancelled,
      EventStatus.Unpublished,
      EventStatus.Deleted,
    ]) {
      const id = await event();
      const link = await invite(id);
      const stored = persistence.store.state.events.find((e) => e.id === id)!;
      stored.status = status;
      const expected = status === EventStatus.Cancelled ? 409 : 404;
      assert.equal(
        (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
        expected,
      );
      assert.equal(
        (await call("GET", `/invites/${link.token}`)).status,
        expected === 409 ? 200 : 404,
      );
      assert.equal(
        (await call("POST", `/events/${id}/invites`, owner, {})).status,
        409,
      );
    }
    const id = await event();
    const link = await invite(id, { maxUses: 10 });
    const stored = persistence.store.state.events.find((e) => e.id === id)!;
    stored.startsAt = clock.now();
    stored.endsAt = new Date(clock.now().getTime() + 1000);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      409,
    );
    persistence.store.state.events.find((e) => e.id === id)!.allowLateJoin =
      true;
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      200,
    );
    clock.advanceSeconds(1);
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, bob, {})).status,
      409,
    );
  });

  it("бан из B5 запрещает принятие без расходования ссылки; после разблокировки запись доступна", async () => {
    const id = await event();
    const link = await invite(id);
    assert.equal(
      (
        await call("PUT", `/events/${id}/bans/${aliceId}`, owner, {
          reason: "Нарушение правил",
        })
      ).status,
      200,
    );
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      403,
    );
    assert.equal((await list(id))[0].usedCount, 0);
    assert.equal(
      await persistence.participations.findByEventAndUser(id, aliceId),
      null,
    );
    assert.equal(
      (await call("DELETE", `/events/${id}/bans/${aliceId}`, owner)).status,
      204,
    );
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      200,
    );
  });

  it("B4: принятие приглашения и одобрение заявки конкурируют за последний слот", async () => {
    const id = await event(10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 3,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const roleSlotId = stored.roleSlots[0].id;
    const link = await invite(id, { roleSlotId, maxUses: 10 });
    const pending = await call("POST", `/events/${id}/participation`, bob, {
      roleSlotId,
    });
    assert.equal(pending.status, 201);
    const responses = await Promise.all([
      call("POST", `/invites/${link.token}/accept`, alice, {}),
      call(
        "POST",
        `/events/${id}/participations/${record(pending.body).id}/approve`,
        owner,
        {},
      ),
    ]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await persistence.participations.countConfirmed(id), 1);
    assert.equal(
      (await list(id))[0].usedCount,
      responses[0].status === 200 ? 1 : 0,
    );
  });

  it("откатывает участие и квоты команды/роли при ошибке сохранения счётчика", async () => {
    const id = await event(10, {
      format: "player_game",
      minParticipants: 1,
      teamCount: 1,
      teamSize: 1,
      roles: [{ code: "goalkeeper", name: "Вратарь", defaultCount: 1 }],
    });
    const stored = (await persistence.events.findById(id))!;
    const link = await invite(id, { roleSlotId: stored.roleSlots[0].id });
    const update = persistence.invites.update;
    persistence.invites.update = async () => {
      throw new Error("Ошибка хранилища");
    };
    try {
      assert.equal(
        (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
        500,
      );
      assert.equal(
        await persistence.participations.findByEventAndUser(id, aliceId),
        null,
      );
      assert.equal((await list(id))[0].usedCount, 0);
      const preview = record(
        (await call("GET", `/invites/${link.token}`)).body,
      );
      assert.equal(preview.valid, true);
      assert.equal(record(preview.team).taken, 0);
      assert.equal(record(preview.roleSlot).taken, 0);
    } finally {
      persistence.invites.update = update;
    }
    assert.equal(
      (await call("POST", `/invites/${link.token}/accept`, alice, {})).status,
      200,
    );
  });
});
