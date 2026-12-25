import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { configureApp } from "../app.setup";
import { NotificationsService } from "../notifications/notifications.service";
import { NotificationType } from "../notifications/notification.entity";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { AdminPostDto, AdminPostPageDto } from "../social/social.dto";
import {
  FakeClock,
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import { PostModerationModule } from "./post-moderation.module";
import { PostModerationService } from "./post-moderation.service";

describe("HTTP модерация постов", () => {
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  let app: INestApplication;
  let base: string;
  let author: { id: number; token: string };
  let organization: { id: number; token: string; organizationId: number };
  let adminToken: string;

  async function call<T = Record<string, unknown>>(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ) {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? (JSON.parse(text) as T) : (undefined as T),
    };
  }

  function post(
    id: number,
    authorId = author.id,
    status = PostStatus.Published,
  ): AuthorPost {
    return {
      id,
      authorUserId: authorId,
      text: `Текст поста ${id}`,
      photo: Buffer.from("photo"),
      photoMime: "image/png",
      status,
      hiddenReason: status === PostStatus.Hidden ? "Уже скрытый пост" : null,
      hiddenByUserId: null,
      hiddenAt: status === PostStatus.Hidden ? clock.now() : null,
      deletedAt: status === PostStatus.Deleted ? clock.now() : null,
      createdAt: clock.now(),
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
              ADMIN_LOGIN: "post-admin",
              ADMIN_PASSWORD: "test-password-123",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        PostModerationModule,
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, { logger: false });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    const registered = await call<{ access_token: string }>(
      "POST",
      "/register",
      undefined,
      {
        name: "Автор постов",
        login: "post-author",
        password: "test-password-123",
      },
    );
    assert.equal(registered.status, 201);
    author = {
      id: (await persistence.users.findByLogin("post-author"))!.id,
      token: registered.body.access_token,
    };
    const orgRegistered = await call<{ access_token: string }>(
      "POST",
      "/register/organization",
      undefined,
      {
        name: "Организатор",
        login: "post-club",
        password: "test-password-123",
        organization: {
          name: "Спортивный клуб",
          description: "Клуб для встреч",
          sportIds: [1],
        },
      },
    );
    assert.equal(orgRegistered.status, 201);
    const orgUser = (await persistence.users.findByLogin("post-club"))!;
    organization = {
      id: orgUser.id,
      token: orgRegistered.body.access_token,
      organizationId: (await persistence.organizations.findByAccountId(
        orgUser.id,
      ))!.id,
    };
    const login = await call<{ access_token: string }>(
      "POST",
      "/login",
      undefined,
      { login: "post-admin", password: "test-password-123" },
    );
    assert.equal(login.status, 200);
    adminToken = login.body.access_token;
  });

  beforeEach(() => {
    persistence.store.state.posts = [
      post(1),
      post(2, organization.id),
      post(3, author.id, PostStatus.Hidden),
      post(4, author.id, PostStatus.Deleted),
    ];
    persistence.store.state.notifications = [];
  });

  after(async () => {
    await app?.close();
  });

  it("гости и любые неадминистраторы не могут читать очередь или скрывать посты", async () => {
    for (const [token, expected] of [
      [undefined, 401],
      [author.token, 403],
      [organization.token, 403],
    ] as const) {
      assert.equal((await call("GET", "/admin/posts", token)).status, expected);
      assert.equal(
        (
          await call("POST", "/admin/posts/1/hide", token, {
            reason: "Причина скрытия",
          })
        ).status,
        expected,
      );
    }
    assert.equal(persistence.store.state.posts[0].status, PostStatus.Published);
  });

  it("сервис проверяет роль даже без HTTP guard", async () => {
    const service = app.get(PostModerationService);
    const actor = { id: author.id, role: UserRole.User, sessionId: "test" };
    await assert.rejects(service.list({}, actor), { status: 403 });
    await assert.rejects(service.hide(1, "Причина скрытия", actor), {
      status: 403,
    });
  });

  it("очередь исключает удалённые, сортирует и показывает причину, но не фото скрытых", async () => {
    const first = await call<AdminPostPageDto>(
      "GET",
      "/admin/posts?page=1&limit=2",
      adminToken,
    );
    assert.equal(first.status, 200);
    assert.deepEqual(
      first.body.items.map((item) => item.id),
      [3, 2],
    );
    assert.equal(first.body.total, 3);
    assert.equal(first.body.items[0].hiddenReason, "Уже скрытый пост");
    assert.equal(first.body.items[0].photoUrl, null);
    assert.equal("photo" in first.body.items[0], false);
    assert.equal(first.body.items[1].author.name, "Спортивный клуб");
    assert.equal(
      first.body.items[1].author.profileUrl,
      `/organizations/${organization.organizationId}`,
    );
    const second = await call<AdminPostPageDto>(
      "GET",
      "/admin/posts?page=2&limit=2",
      adminToken,
    );
    assert.deepEqual(
      second.body.items.map((item) => item.id),
      [1],
    );
    assert.equal(
      (await call("GET", "/admin/posts?limit=101", adminToken)).status,
      400,
    );
  });

  it("обязательная причина проверяется после trim, без побочных эффектов", async () => {
    for (const body of [
      {},
      { reason: null },
      { reason: 12 },
      { reason: "    " },
      { reason: "  1234  " },
      { reason: "я".repeat(1001) },
    ]) {
      assert.equal(
        (await call("POST", "/admin/posts/1/hide", adminToken, body)).status,
        400,
      );
    }
    assert.equal(persistence.store.state.posts[0].status, PostStatus.Published);
    assert.equal(persistence.store.state.notifications.length, 0);
  });

  it("скрытие и уведомление с причиной сохраняются вместе; повтор не меняет причину", async () => {
    const hidden = await call<AdminPostDto>(
      "POST",
      "/admin/posts/1/hide",
      adminToken,
      { reason: "  Запрещённая реклама  " },
    );
    assert.equal(hidden.status, 200);
    assert.equal(hidden.body.status, PostStatus.Hidden);
    assert.equal(hidden.body.hiddenReason, "Запрещённая реклама");
    assert.equal(hidden.body.photoUrl, null);
    assert.equal(
      hidden.body.hiddenAt,
      persistence.store.state.posts[0].hiddenAt!.toISOString(),
    );
    const notifications = persistence.store.state.notifications;
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].userId, author.id);
    assert.equal(notifications[0].type, NotificationType.PostHidden);
    assert.match(notifications[0].body, /Запрещённая реклама/);
    assert.equal(notifications[0].link, `/people/${author.id}`);
    assert.deepEqual(notifications[0].payload, {
      postId: 1,
      reason: "Запрещённая реклама",
      authorUserId: author.id,
    });
    assert.equal(
      (
        await call("POST", "/admin/posts/1/hide", adminToken, {
          reason: "Другая причина",
        })
      ).status,
      409,
    );
    assert.equal(notifications.length, 1);
    assert.equal(
      persistence.store.state.posts[0].hiddenReason,
      "Запрещённая реклама",
    );
  });

  it("уведомление организации ведёт на профиль организации", async () => {
    assert.equal(
      (
        await call("POST", "/admin/posts/2/hide", adminToken, {
          reason: "Неподходящий материал",
        })
      ).status,
      200,
    );
    const notification = persistence.store.state.notifications[0];
    assert.equal(notification.userId, organization.id);
    assert.equal(
      notification.link,
      `/organizations/${organization.organizationId}`,
    );
  });

  it("неизвестные и удалённые посты дают 404", async () => {
    for (const id of [4, 999]) {
      assert.equal(
        (
          await call("POST", `/admin/posts/${id}/hide`, adminToken, {
            reason: "Причина скрытия",
          })
        ).status,
        404,
      );
    }
    assert.equal(persistence.store.state.notifications.length, 0);
  });

  it("сбой уведомления откатывает скрытие и запись уведомления", async () => {
    const notifications = app.get(NotificationsService);
    const original = notifications.notify.bind(notifications);
    notifications.notify = async (tx, input) => {
      await original(tx, input);
      throw new Error("notification failure");
    };
    try {
      assert.equal(
        (
          await call("POST", "/admin/posts/1/hide", adminToken, {
            reason: "Причина скрытия",
          })
        ).status,
        500,
      );
      assert.equal(
        persistence.store.state.posts[0].status,
        PostStatus.Published,
      );
      assert.equal(persistence.store.state.posts[0].hiddenReason, null);
      assert.equal(persistence.store.state.notifications.length, 0);
    } finally {
      notifications.notify = original;
    }
  });

  it("два одновременных скрытия создают ровно одно уведомление", async () => {
    const responses = await Promise.all(
      [1, 2].map(() =>
        call("POST", "/admin/posts/1/hide", adminToken, {
          reason: "Причина скрытия",
        }),
      ),
    );
    assert.deepEqual(
      responses.map((response) => response.status).sort(),
      [200, 409],
    );
    assert.equal(persistence.store.state.notifications.length, 1);
  });
});
