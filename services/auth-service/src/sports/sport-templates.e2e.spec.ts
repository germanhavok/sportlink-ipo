import assert from "node:assert/strict";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { after, before, describe, it } from "node:test";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { systemClock } from "../common/clock";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { SportsModule } from "./sports.module";

describe("C1b: шаблоны и очередь через HTTP", () => {
  let app: INestApplication;
  let base: string;
  let admin: string;
  let user: string;
  const persistence = createInMemoryPersistence(systemClock);
  const password = "test-passphrase-123";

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
    return {
      status: response.status,
      body: raw ? JSON.parse(raw) : undefined,
      etag: response.headers.get("etag"),
    };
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
              ADMIN_LOGIN: "root.templates",
              ADMIN_PASSWORD: password,
              NODE_ENV: "test",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        SportsModule,
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, { logger: false });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    admin = (
      await call("POST", "/login", undefined, {
        login: "root.templates",
        password,
      })
    ).body.access_token;
    user = (
      await call("POST", "/register", undefined, {
        login: "templates.user",
        password,
        name: "Автор",
      })
    ).body.access_token;
  });

  after(async () => {
    await app?.close();
  });

  it("POST/PATCH возвращает полный шаблон, ETag и 412; частичный PATCH сохраняет остальные поля", async () => {
    const created = await call("POST", "/sports", admin, {
      name: "Падел",
      defaultFormat: "head_to_head",
      template: {
        minParticipants: 2,
        maxParticipants: 4,
        minAge: 16,
        equipment: ["Ракетка"],
        roles: [{ code: "player", name: "Игрок", defaultCount: 2 }],
        lockedFields: ["minAge"],
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.etag, '"1"');
    const id = created.body.id;
    assert.deepEqual(created.body.template.equipment, ["Ракетка"]);
    assert.equal(created.body.template.durationMinutes, null);
    const patched = await call(
      "PATCH",
      `/sports/${id}`,
      admin,
      { template: { maxParticipants: 6, conditions: null } },
      '"1"',
    );
    assert.equal(patched.status, 200);
    assert.equal(patched.etag, '"2"');
    assert.equal(patched.body.template.minParticipants, 2);
    assert.equal(patched.body.template.maxParticipants, 4);
    assert.deepEqual(patched.body.template.roles, created.body.template.roles);
    assert.equal(
      (
        await call(
          "PATCH",
          `/sports/${id}`,
          admin,
          { template: { minAge: 18 } },
          '"1"',
        )
      ).status,
      412,
    );
    assert.equal(
      (
        await call(
          "PATCH",
          `/sports/${id}`,
          admin,
          { template: { minParticipants: 7 } },
          '"2"',
        )
      ).status,
      400,
    );
    assert.equal((await call("GET", `/sports/${id}`)).body.version, 2);
    assert.equal(
      (
        await call(
          "PATCH",
          `/sports/${id}`,
          admin,
          { template: { minParticipants: null } },
          '"2"',
        )
      ).body.template.minParticipants,
      null,
    );
    assert.equal(
      (await call("GET", "/sports?search=Падел")).body[0].template
        .maxParticipants,
      4,
    );
    assert.equal(
      (await call("GET", "/sports/suggest?q=Падел")).body[0].template
        .maxParticipants,
      4,
    );
  });

  it("отклоняет неизвестные закрепления, повторные роли, неверные типы и диапазоны", async () => {
    for (const template of [
      { lockedFields: ["unknown"] },
      { lockedFields: ["minAge", "minAge"] },
      { lockedFields: null },
      { roles: [{ code: "Player", name: "Игрок", defaultCount: 1 }] },
      {
        roles: [
          { code: "p", name: "Игрок", defaultCount: 1 },
          { code: "p", name: "Другой", defaultCount: 2 },
        ],
      },
      { minAge: 121 },
      { minAge: 18, maxAge: 16 },
      { levelMin: "advanced", levelMax: "beginner" },
      { beginnerFriendly: "true" },
      { beginnerFriendly: null },
      { locationType: "space" },
      { teamSize: 101 },
      { equipment: [""] },
      { roles: [{ code: "p", name: "Игрок", defaultCount: 0 }] },
      { durationMinutes: 1441 },
    ]) {
      const response = await call("POST", "/sports", admin, {
        name: "Неверный шаблон",
        template,
      });
      assert.equal(
        response.status,
        400,
        JSON.stringify({ template, response }),
      );
    }
    assert.equal(
      (
        await call("POST", "/sports", admin, {
          name: "Неверный шаблон",
          template: null,
        })
      ).status,
      400,
    );
  });

  it("очередь показывает автора и пагинацию; convert сохраняет id, обрабатывает конфликт и повтор", async () => {
    const actor = persistence.store.state.users.find(
      (item) => item.login === "templates.user",
    )!;
    const custom = await persistence.sports.findOrCreateCustom(
      "Ёжбол",
      actor.id,
    );
    const another = await persistence.sports.findOrCreateCustom(
      "Другой вариант",
      actor.id,
    );
    const queue = await call(
      "GET",
      "/admin/custom-sports?search=ЕЖБОЛ&page=1&limit=1",
      admin,
    );
    assert.equal(queue.status, 200);
    assert.equal(queue.body.total, 1);
    assert.equal(queue.body.page, 1);
    assert.equal(queue.body.limit, 1);
    assert.deepEqual(queue.body.items[0], {
      id: custom.id,
      name: "Ёжбол",
      normalizedName: "ежбол",
      createdBy: { id: actor.id, name: "Автор" },
      eventsCount: 0,
      organizationsCount: 0,
      createdAt: custom.createdAt.toISOString(),
    });
    assert.equal(
      (await call("GET", "/admin/custom-sports?search=%25", admin)).body.total,
      0,
    );
    assert.equal(
      (await call("GET", "/admin/custom-sports?page=0", admin)).status,
      400,
    );
    assert.equal(
      (
        await call("POST", `/admin/custom-sports/${custom.id}/convert`, admin, {
          name: "ФУТБОЛ",
          defaultFormat: "open_group",
        })
      ).status,
      409,
    );
    assert.equal(
      (await persistence.sports.findById(custom.id))?.isAdminDefined,
      false,
    );
    assert.equal(
      (
        await call("POST", `/admin/custom-sports/${custom.id}/convert`, admin, {
          name: another.name,
          defaultFormat: "open_group",
        })
      ).status,
      409,
    );
    const converted = await call(
      "POST",
      `/admin/custom-sports/${custom.id}/convert`,
      admin,
      { defaultFormat: "open_group", template: { durationMinutes: 60 } },
    );
    assert.equal(converted.status, 200);
    assert.equal(converted.body.id, custom.id);
    assert.equal(converted.body.version, 2);
    assert.equal(converted.body.isAdminDefined, true);
    assert.equal(converted.body.template.durationMinutes, 60);
    assert.equal((await call("GET", `/sports/${custom.id}`)).status, 200);
    assert.equal(
      (await call("GET", "/admin/custom-sports?search=ежбол", admin)).body
        .total,
      0,
    );
    assert.equal(
      (
        await call("POST", `/admin/custom-sports/${custom.id}/convert`, admin, {
          defaultFormat: "open_group",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call("POST", "/admin/custom-sports/999999/convert", admin, {
          defaultFormat: "open_group",
        })
      ).status,
      404,
    );
  });

  it("доступ к очереди и обоим действиям есть только у администратора; link возвращает 204", async () => {
    const custom = await persistence.sports.findOrCreateCustom("Кольцебол", 1);
    const target = await persistence.sports.findOrCreateCustom(
      "Неофициальная цель",
      1,
    );
    for (const [method, path, body] of [
      ["GET", "/admin/custom-sports", undefined],
      [
        "POST",
        `/admin/custom-sports/${custom.id}/convert`,
        { defaultFormat: "open_group" },
      ],
      ["POST", `/admin/custom-sports/${custom.id}/link`, { sportId: 1 }],
    ] as const) {
      assert.equal((await call(method, path, undefined, body)).status, 401);
      assert.equal((await call(method, path, user, body)).status, 403);
    }
    assert.equal(
      (
        await call("POST", `/admin/custom-sports/${custom.id}/link`, admin, {
          sportId: target.id,
        })
      ).status,
      400,
    );
    assert.equal(
      (await call("POST", "/admin/custom-sports/1/link", admin, { sportId: 2 }))
        .status,
      400,
    );
    assert.equal(
      (
        await call("POST", `/admin/custom-sports/${custom.id}/link`, admin, {
          sportId: 999999,
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await call("POST", `/admin/custom-sports/${custom.id}/link`, admin, {
          sportId: 1,
        })
      ).status,
      204,
    );
    assert.equal(await persistence.sports.findById(custom.id), null);
  });
});
