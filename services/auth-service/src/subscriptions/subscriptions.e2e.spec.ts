import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { TEST_AUTH_CONFIG } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { UserRole } from "../users/user-role.enum";
import { SubscriptionsModule } from "./subscriptions.module";
import { AuthorsService } from "../social/authors.service";

describe("HTTP: подписки и лента", () => {
  let app: INestApplication;
  let base: string;
  let sequence = 0;
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  async function call(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const raw = await response.text();
    return { status: response.status, body: raw ? JSON.parse(raw) : undefined };
  }
  async function register(isPublic = false) {
    const login = `subscription-${++sequence}`;
    const response = await call("POST", "/register", undefined, {
      login,
      name: login,
      password: "Subscriptions-2026!",
    });
    assert.equal(response.status, 201);
    const user = (await persistence.users.findByLogin(login))!;
    await persistence.profiles.saveProfile(user.id, { isPublic }, clock.now());
    return { id: user.id, token: String(response.body.access_token) };
  }
  before(async () => {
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
        SubscriptionsModule,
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
  });
  after(async () => {
    await app?.close();
  });

  it("гости не читают ленту/подписки и не могут подписываться", async () => {
    for (const [method, path] of [
      ["GET", "/feed"],
      ["GET", "/subscriptions"],
      ["GET", "/authors/1/subscription"],
      ["PUT", "/authors/1/subscription"],
      ["DELETE", "/authors/1/subscription"],
    ]) {
      assert.equal((await call(method, path)).status, 401);
      assert.equal((await call(method, path, "bad-token")).status, 401);
    }
  });

  it("даёт отписаться от закрывшего профиль автора без раскрытия его новых данных", async () => {
    const reader = await register();
    const author = await register(true);
    const stranger = await register();
    await call("PUT", `/authors/${author.id}/subscription`, reader.token);
    await persistence.profiles.saveProfile(
      author.id,
      { isPublic: false },
      clock.now(),
    );
    const stored = persistence.store.state.users.find(
      (u) => u.id === author.id,
    )!;
    stored.name = "Новое закрытое имя";
    const list = await call("GET", "/subscriptions?limit=1", reader.token);
    assert.equal(list.status, 200);
    assert.deepEqual(list.body, {
      items: [
        {
          id: author.id,
          available: false,
          name: "Автор больше недоступен",
          kind: "user",
          organizationId: null,
          profileUrl: `/people/${author.id}`,
        },
      ],
      nextCursor: null,
    });
    assert.deepEqual(
      (await call("GET", `/authors/${author.id}/subscription`, reader.token))
        .body,
      { subscribed: true },
    );
    assert.deepEqual(
      (await call("GET", "/subscriptions", stranger.token)).body,
      { items: [], nextCursor: null },
    );
    assert.equal(
      (await call("DELETE", `/authors/${author.id}/subscription`, reader.token))
        .status,
      204,
    );
    assert.deepEqual((await call("GET", "/subscriptions", reader.token)).body, {
      items: [],
      nextCursor: null,
    });
    for (const role of [UserRole.Organization, UserRole.Admin]) {
      persistence.store.state.users.find((u) => u.id === reader.id)!.role =
        role;
      assert.equal(
        (await call("GET", "/subscriptions", reader.token)).status,
        403,
      );
    }
  });

  it("валидирует limit, cursor и author id; пустая лента и повторные операции корректны", async () => {
    const reader = await register();
    const author = await register(true);
    assert.deepEqual((await call("GET", "/feed", reader.token)).body, {
      items: [],
      nextCursor: null,
    });
    for (const query of [
      "limit=0",
      "limit=101",
      "limit=1.5",
      "beforeId=0",
      "beforeId=-1",
      "beforeId=2147483648",
    ]) {
      assert.equal(
        (await call("GET", `/feed?${query}`, reader.token)).status,
        400,
      );
    }
    assert.equal(
      (await call("PUT", "/authors/no-id/subscription", reader.token)).status,
      404,
    );
    assert.equal(
      (await call("PUT", `/authors/${reader.id}/subscription`, reader.token))
        .status,
      400,
    );
    for (let i = 0; i < 2; i++) {
      const follow = await call(
        "PUT",
        `/authors/${author.id}/subscription`,
        reader.token,
      );
      assert.equal(follow.status, 200);
      assert.deepEqual(follow.body, { subscribed: true });
    }
    assert.equal(
      persistence.store.state.subscriptions.filter(
        (s) => s.followerUserId === reader.id,
      ).length,
      1,
    );
    assert.deepEqual(
      (await call("GET", `/authors/${author.id}/subscription`, reader.token))
        .body,
      { subscribed: true },
    );
    await persistence.profiles.saveProfile(
      author.id,
      { isPublic: false },
      clock.now(),
    );
    assert.equal(
      (await call("PUT", `/authors/${author.id}/subscription`, reader.token))
        .status,
      404,
    );
    for (let i = 0; i < 2; i++) {
      assert.equal(
        (
          await call(
            "DELETE",
            `/authors/${author.id}/subscription`,
            reader.token,
          )
        ).status,
        204,
      );
    }
  });

  it("сохраняет пост и рассылку атомарно, откатывает оба при ошибке", async () => {
    const reader = await register();
    const author = await register(true);
    await call("PUT", `/authors/${author.id}/subscription`, reader.token);
    const authorDto = await app.get(AuthorsService).findPublic(author.id);
    const notificationsBefore = persistence.store.state.notifications.length;
    const postsBefore = persistence.store.state.posts.length;
    await assert.rejects(
      persistence.transactions.run(async (tx) => {
        const saved = await tx.posts.create({
          authorUserId: author.id,
          text: "Текст",
          photo: null,
          photoMime: null,
          createdAt: clock.now(),
        });
        await tx.subscriptions.notifyFollowers(saved, authorDto);
        throw new Error("rollback");
      }),
      /rollback/,
    );
    assert.equal(persistence.store.state.posts.length, postsBefore);
    assert.equal(
      persistence.store.state.notifications.length,
      notificationsBefore,
    );
    const saved = await persistence.transactions.run(async (tx) => {
      const post = await tx.posts.create({
        authorUserId: author.id,
        text: "Новый пост",
        photo: null,
        photoMime: null,
        createdAt: clock.now(),
      });
      await tx.subscriptions.notifyFollowers(post, authorDto);
      return post;
    });
    const feed = await call("GET", "/feed?limit=1", reader.token);
    assert.equal(feed.status, 200);
    assert.equal(feed.body.items[0].id, saved.id);
    assert.equal(
      persistence.store.state.notifications.filter(
        (n) => n.userId === reader.id,
      ).length,
      1,
    );
  });

  it("администратор читает пустую ленту, но не может подписаться", async () => {
    const admin = await persistence.users.create({
      login: "subscription-admin",
      name: "Администратор",
      passwordHash: "unused",
      role: UserRole.Admin,
    });
    // Роли меняются в том же хранилище, откуда guard читает аккаунт по токену.
    const reader = await register();
    const stored = persistence.store.state.users.find(
      (u) => u.id === reader.id,
    )!;
    stored.role = admin.role;
    assert.equal((await call("GET", "/feed", reader.token)).status, 200);
    assert.equal(
      (await call("PUT", `/authors/${reader.id}/subscription`, reader.token))
        .status,
      403,
    );
    assert.equal(
      (await call("DELETE", `/authors/${reader.id}/subscription`, reader.token))
        .status,
      403,
    );
  });
});
