import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AuthModule } from "../auth/auth.module";
import { configureApp } from "../app.setup";
import { ActivityEvent } from "../events/activity-event.entity";
import { EVENTS_REPOSITORY } from "../events/events.repository";
import {
  FakeClock,
  createInMemoryPersistence,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import { CommentsController } from "./comments.controller";
import { EventCommentDto, EventCommentPageDto } from "./comments.dto";
import { CommentsService } from "./comments.service";
import { OptionalAccessTokenGuard } from "../auth/guards/optional-access-token.guard";
import { NotificationsModule } from "../notifications/notifications.module";
import { NotificationsService } from "../notifications/notifications.service";

describe("HTTP обсуждение мероприятия (in-memory)", () => {
  let app: INestApplication;
  let base: string;
  let author: { id: number; token: string };
  let visitor: { id: number; token: string };
  let organization: { id: number; token: string };
  let adminToken: string;
  const events = new Map<number, ActivityEvent>();
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);

  async function call<T = Record<string, unknown>>(
    method: string,
    path: string,
    token?: string,
    body?: unknown,
  ): Promise<{ status: number; body: T }> {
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

  async function register(
    login: string,
  ): Promise<{ id: number; token: string }> {
    const response = await call<{ access_token: string }>(
      "POST",
      "/register",
      undefined,
      { name: login, login, password: "test-password-123" },
    );
    assert.equal(response.status, 201);
    const user = await persistence.users.findByLogin(login);
    return { id: user!.id, token: response.body.access_token };
  }

  function event(
    id: number,
    ownerId: number,
    status = "published",
    organizationId?: number,
  ): void {
    events.set(id, {
      id,
      organizerUserId: ownerId,
      status,
      organizationId,
    } as unknown as ActivityEvent);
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
              ADMIN_LOGIN: "comments-admin",
              ADMIN_PASSWORD: "test-password-123",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        NotificationsModule,
      ],
      controllers: [CommentsController],
      providers: [
        CommentsService,
        OptionalAccessTokenGuard,
        {
          provide: EVENTS_REPOSITORY,
          useValue: {
            findById: async (id: number) =>
              structuredClone(events.get(id) ?? null),
          },
        },
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, { logger: false });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    author = await register("comments-author");
    visitor = await register("comments-visitor");
    const org = await call<{ access_token: string }>(
      "POST",
      "/register/organization",
      undefined,
      {
        login: "comments-club",
        password: "test-password-123",
        name: "Представитель клуба",
        organization: {
          name: "Спортивный клуб",
          description: "Клуб для встреч",
          sportIds: [1],
        },
      },
    );
    assert.equal(org.status, 201, JSON.stringify(org.body));
    const account = await persistence.users.findByLogin("comments-club");
    organization = { id: account!.id, token: org.body.access_token };
    const login = await call<{ access_token: string }>(
      "POST",
      "/login",
      undefined,
      { login: "comments-admin", password: "test-password-123" },
    );
    assert.equal(login.status, 200);
    adminToken = login.body.access_token;
    event(1, author.id);
    event(2, author.id);
  });
  after(async () => {
    await app?.close();
  });

  it("сценарий 5: вопрос незаписанного, ответ организатора, публичное чтение и независимое скрытие", async () => {
    const question = await call<EventCommentDto>(
      "POST",
      "/events/1/comments",
      visitor.token,
      { body: "Нужен ли свой мяч?" },
    );
    assert.equal(question.status, 201);
    assert.equal(question.body.isOrganizer, false);
    assert.deepEqual(question.body.author, {
      id: visitor.id,
      name: "comments-visitor",
    });
    const answer = await call<EventCommentDto>(
      "POST",
      "/events/1/comments",
      author.token,
      { body: "Мяч возьму с собой", parentId: question.body.id },
    );
    assert.equal(answer.status, 201);
    assert.equal(answer.body.isOrganizer, true);
    assert.equal(answer.body.parentId, question.body.id);
    const notifications = await persistence.notifications.list({
      userId: visitor.id,
      unreadOnly: false,
      page: 1,
      limit: 20,
    });
    assert.equal(notifications.total, 1);
    assert.equal(notifications.items[0].type, "comment_reply");
    assert.equal(notifications.items[0].link, "/events/1");
    assert.deepEqual(notifications.items[0].payload, {
      eventId: 1,
      commentId: answer.body.id,
      parentId: question.body.id,
    });
    assert.equal(
      (
        await call("POST", "/events/1/comments", undefined, {
          body: "Вопрос гостя",
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await call("POST", "/events/1/comments", author.token, {
          body: "Вложенный ответ",
          parentId: answer.body.id,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call("POST", "/events/2/comments", author.token, {
          body: "Чужое обсуждение",
          parentId: question.body.id,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await call(
          "POST",
          `/admin/comments/${question.body.id}/hide`,
          visitor.token,
          { reason: "Нарушает правила" },
        )
      ).status,
      403,
    );
    const hidden = await call<EventCommentDto>(
      "POST",
      `/admin/comments/${question.body.id}/hide`,
      adminToken,
      { reason: "Нарушает правила" },
    );
    assert.equal(hidden.status, 200);
    assert.equal(hidden.body.body, question.body.body);
    assert.equal(hidden.body.hiddenReason, "Нарушает правила");
    for (const token of [undefined, visitor.token, author.token]) {
      const page = await call<EventCommentPageDto>(
        "GET",
        "/events/1/comments",
        token,
      );
      assert.equal(page.status, 200);
      assert.equal(page.body.total, 2);
      assert.equal(page.body.items[0].body, null);
      assert.equal(page.body.items[0].status, "hidden");
      assert.equal("hiddenReason" in page.body.items[0], false);
      assert.equal(page.body.items[1].body, "Мяч возьму с собой");
    }
    const admin = await call<EventCommentPageDto>(
      "GET",
      "/admin/events/1/comments",
      adminToken,
    );
    assert.equal(admin.body.items[0].hiddenReason, "Нарушает правила");
    assert.equal(admin.body.items[0].body, question.body.body);
    assert.equal(
      (await call("GET", "/admin/events/1/comments", visitor.token)).status,
      403,
    );
    const secondPage = await call<EventCommentPageDto>(
      "GET",
      "/events/1/comments?page=2&limit=1",
    );
    assert.equal(secondPage.body.items[0].id, answer.body.id);
    assert.equal(secondPage.body.total, 2);
  });

  it("различает гостя, автора и администратора для непубличных статусов; отменённое только читается", async () => {
    for (const status of ["unpublished", "deleted", "draft"]) {
      event(3, author.id, status);
      assert.equal((await call("GET", "/events/3/comments")).status, 404);
      assert.equal(
        (await call("GET", "/events/3/comments", visitor.token)).status,
        404,
      );
      assert.equal(
        (await call("GET", "/events/3/comments", author.token)).status,
        200,
      );
      assert.equal(
        (await call("GET", "/events/3/comments", adminToken)).status,
        200,
      );
      const closed = await call("POST", "/events/3/comments", author.token, {
        body: "Вопрос",
      });
      assert.equal(closed.status, 409);
      assert.equal(closed.body.message, "Обсуждение закрыто");
    }
    event(3, author.id, "cancelled");
    assert.equal((await call("GET", "/events/3/comments")).status, 200);
    assert.equal(
      (
        await call("POST", "/events/3/comments", visitor.token, {
          body: "Вопрос",
        })
      ).status,
      409,
    );
    assert.equal((await call("GET", "/events/999/comments")).status, 404);
    assert.equal(
      (await call("GET", "/events/1/comments", "invalid")).status,
      401,
    );
  });

  it("выделяет аккаунт организации-автора и сохраняет ответы после удаления корня", async () => {
    const org = await persistence.organizations.findByAccountId(
      organization.id,
    );
    event(4, author.id, "published", org!.id);
    const question = await call<EventCommentDto>(
      "POST",
      "/events/4/comments",
      visitor.token,
      { body: "Можно новичкам?" },
    );
    const answer = await call<EventCommentDto>(
      "POST",
      "/events/4/comments",
      organization.token,
      { body: "Да, приходите", parentId: question.body.id },
    );
    assert.equal(answer.status, 201);
    assert.equal(answer.body.isOrganizer, true);
    assert.equal(
      (
        await call(
          "DELETE",
          `/events/4/comments/${question.body.id}`,
          author.token,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await call(
          "DELETE",
          `/events/1/comments/${question.body.id}`,
          visitor.token,
        )
      ).status,
      404,
    );
    for (let i = 0; i < 2; i++)
      assert.equal(
        (
          await call(
            "DELETE",
            `/events/4/comments/${question.body.id}`,
            visitor.token,
          )
        ).status,
        204,
      );
    const page = await call<EventCommentPageDto>("GET", "/events/4/comments");
    assert.equal(page.body.total, 2);
    assert.equal(page.body.items[0].body, "Сообщение удалено автором");
    assert.equal(page.body.items[0].status, "visible");
    assert.equal(page.body.items[1].body, "Да, приходите");
    event(4, author.id, "unpublished", org!.id);
    assert.equal(
      (await call("GET", "/events/4/comments", organization.token)).status,
      200,
    );
  });

  it("возвращает скрытый вопрос, очищает модерацию и сохраняет ответы при повторе", async () => {
    event(7, author.id);
    const question = await call<EventCommentDto>(
      "POST",
      "/events/7/comments",
      visitor.token,
      { body: "Где встречаемся?" },
    );
    const reply = await call<EventCommentDto>(
      "POST",
      "/events/7/comments",
      author.token,
      { body: "У входа", parentId: question.body.id },
    );
    assert.equal(question.status, 201);
    assert.equal(reply.status, 201);
    const path = `/admin/comments/${question.body.id}`;
    assert.equal(
      (
        await call("POST", `${path}/hide`, adminToken, {
          reason: "Ошибочная модерация",
        })
      ).status,
      200,
    );
    const hidden = await persistence.comments.findById(question.body.id);
    assert.ok(hidden!.hiddenByUserId);
    assert.ok(hidden!.hiddenAt);
    const hiddenPage = await call<EventCommentPageDto>(
      "GET",
      "/events/7/comments",
    );
    assert.equal(hiddenPage.body.items[0].body, null);
    for (const token of [
      undefined,
      visitor.token,
      author.token,
      organization.token,
    ]) {
      assert.equal(
        (await call("POST", `${path}/restore`, token)).status,
        token === undefined ? 401 : 403,
      );
      assert.equal(
        (await persistence.comments.findById(question.body.id))!.status,
        "hidden",
      );
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      const restored = await call<EventCommentDto>(
        "POST",
        `${path}/restore`,
        adminToken,
      );
      assert.equal(restored.status, 200);
      assert.equal(restored.body.body, "Где встречаемся?");
      assert.equal(restored.body.status, "visible");
      assert.equal(restored.body.hiddenReason, null);
      const saved = await persistence.comments.findById(question.body.id);
      assert.equal(saved!.hiddenReason, null);
      assert.equal(saved!.hiddenByUserId, null);
      assert.equal(saved!.hiddenAt, null);
      assert.equal(saved!.createdAt.getTime(), hidden!.createdAt.getTime());
      const page = await call<EventCommentPageDto>("GET", "/events/7/comments");
      assert.equal(page.body.total, 2);
      assert.deepEqual(page.body.items, [question.body, reply.body]);
    }
    assert.equal(
      (await call("POST", "/admin/comments/999999/restore", adminToken)).status,
      404,
    );
    assert.equal(
      (await call("POST", "/admin/comments/abc/restore", adminToken)).status,
      404,
    );
  });

  it("при восстановлении не возвращает текст, удалённый автором", async () => {
    event(8, author.id);
    const comment = await call<EventCommentDto>(
      "POST",
      "/events/8/comments",
      visitor.token,
      { body: "Удаляемый текст" },
    );
    assert.equal(comment.status, 201);
    const path = `/admin/comments/${comment.body.id}`;
    assert.equal(
      (
        await call("POST", `${path}/hide`, adminToken, {
          reason: "Ошибочная модерация",
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "DELETE",
          `/events/8/comments/${comment.body.id}`,
          visitor.token,
        )
      ).status,
      204,
    );
    const deleted = await persistence.comments.findById(comment.body.id);
    assert.ok(deleted!.deletedAt);
    assert.equal(
      (await call("POST", `${path}/restore`, adminToken)).status,
      200,
    );
    const page = await call<EventCommentPageDto>("GET", "/events/8/comments");
    assert.equal(page.body.items[0].body, "Сообщение удалено автором");
    assert.equal(page.body.items[0].status, "visible");
    assert.deepEqual(
      (await persistence.comments.findById(comment.body.id))!.deletedAt,
      deleted!.deletedAt,
    );
  });

  it("проверяет границы текста, родителя, причины и пагинации", async () => {
    for (const body of ["", "   ", "x".repeat(2001)])
      assert.equal(
        (await call("POST", "/events/2/comments", visitor.token, { body }))
          .status,
        400,
      );
    for (const parentId of [0, -1, null, "1", 999])
      assert.equal(
        (
          await call("POST", "/events/2/comments", visitor.token, {
            body: "Вопрос",
            parentId,
          })
        ).status,
        400,
      );
    assert.equal(
      (
        await call("POST", "/events/2/comments", visitor.token, {
          body: "x".repeat(2000),
        })
      ).status,
      201,
    );
    for (const reason of ["", "    ", "1234", "x".repeat(501)])
      assert.equal(
        (await call("POST", "/admin/comments/1/hide", adminToken, { reason }))
          .status,
        400,
      );
    assert.equal(
      (
        await call("POST", "/admin/comments/999/hide", adminToken, {
          reason: "Нарушение правил",
        })
      ).status,
      404,
    );
    for (const query of ["limit=0", "limit=101", "page=-1", "page=abc"])
      assert.equal(
        (await call("GET", `/events/1/comments?${query}`)).status,
        400,
      );
  });

  it("откатывает ответ, если сохранение уведомления не удалось, и не уведомляет о собственном ответе", async () => {
    const question = await call<EventCommentDto>(
      "POST",
      "/events/1/comments",
      visitor.token,
      { body: "Новый вопрос" },
    );
    assert.equal(question.status, 201);
    const before = await persistence.comments.list(1, { page: 1, limit: 100 });
    const service = app.get(NotificationsService);
    const notify = service.notify;
    service.notify = async () => {
      throw new Error("Тестовая ошибка уведомления");
    };
    try {
      const failed = await call("POST", "/events/1/comments", author.token, {
        body: "Не сохранится",
        parentId: question.body.id,
      });
      assert.equal(failed.status, 500);
      assert.equal(
        (await persistence.comments.list(1, { page: 1, limit: 100 })).total,
        before.total,
      );
    } finally {
      service.notify = notify;
    }
    const count = await persistence.notifications.unreadCount(visitor.id);
    assert.equal(
      (
        await call("POST", "/events/1/comments", visitor.token, {
          body: "Сам себе",
          parentId: question.body.id,
        })
      ).status,
      201,
    );
    assert.equal(
      await persistence.notifications.unreadCount(visitor.id),
      count,
    );
  });

  it("публичное чтение безопасно обрабатывает отсутствующую связь автора", async () => {
    const users = persistence.store.state.users;
    persistence.store.state.users = users.filter(
      (user) => user.id !== visitor.id,
    );
    try {
      const page = await call<EventCommentPageDto>("GET", "/events/1/comments");
      assert.equal(page.status, 200);
      assert.deepEqual(page.body.items[0].author, {
        id: visitor.id,
        name: "Удалённый пользователь",
      });
      assert.equal("hiddenReason" in page.body.items[0], false);
    } finally {
      persistence.store.state.users = users;
    }
  });
});
