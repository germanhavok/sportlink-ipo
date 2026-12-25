import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { RecordingPushPort } from "../testing/recording-push-port";
import { UserRole } from "../users/user-role.enum";
import { NotificationType } from "./notification.entity";
import { notificationText } from "./notification-texts";
import { NotificationsModule } from "./notifications.module";
import { NotificationsService } from "./notifications.service";
import { NotificationListDto } from "./notifications.dto";

describe("Уведомления: транзакции и тексты", () => {
  it("фиксирует уведомления вместе с действием и откатывает их при ошибке", async () => {
    const clock = new FakeClock();
    const persistence = createInMemoryPersistence(clock);
    const notifications = new NotificationsService(
      persistence.notifications,
      clock,
      new RecordingPushPort(),
    );
    const user = await persistence.users.create({
      login: "notify-owner",
      name: "Участник",
      passwordHash: "test-only-hash",
      role: UserRole.User,
    });
    const input = {
      userIds: [user.id, user.id],
      type: NotificationType.CommentReply,
      ...notificationText(NotificationType.CommentReply, { eventTitle: "Бег" }),
      link: "/events/1",
      payload: { eventId: 1 },
    };
    await persistence.transactions.run((tx) => notifications.notify(tx, input));
    assert.equal(await persistence.notifications.unreadCount(user.id), 1);
    const first = (await notifications.list(user.id, {})).items[0];
    await notifications.markRead(user.id, [first.id]);
    const readAt = (await notifications.list(user.id, {})).items[0].readAt;
    clock.advanceSeconds(60);
    await notifications.markRead(user.id, [first.id]);
    assert.equal(
      (await notifications.list(user.id, {})).items[0].readAt,
      readAt,
    );
    assert.equal(readAt, "2026-10-19T12:00:00.000Z");
    await assert.rejects(
      persistence.transactions.run(async (tx) => {
        await tx.comments.create({
          eventId: 1,
          authorUserId: user.id,
          body: "Вопрос",
          parentId: null,
          createdAt: clock.now(),
        });
        await notifications.notify(tx, {
          ...input,
          type: NotificationType.ApplicationReceived,
        });
        throw new Error("Откат действия");
      }),
      /Откат действия/,
    );
    assert.equal((await notifications.list(user.id, {})).total, 1);
    assert.equal(
      (await persistence.comments.list(1, { page: 1, limit: 20 })).total,
      0,
    );
    await persistence.transactions.run((tx) =>
      notifications.notify(tx, { ...input, userIds: [] }),
    );
    assert.equal((await notifications.list(user.id, {})).total, 1);
    await assert.rejects(
      persistence.transactions.run((tx) =>
        notifications.notify(tx, { ...input, link: "https://example.com" }),
      ),
      /относительным/,
    );
  });

  it("использует репозиторий вызывающей транзакции вместо глобального", async () => {
    const clock = new FakeClock();
    const persistence = createInMemoryPersistence(clock);
    const service = new NotificationsService(
      {
        ...persistence.notifications,
        createMany: async () => {
          throw new Error("Глобальная запись запрещена");
        },
        list: persistence.notifications.list.bind(persistence.notifications),
        unreadCount: persistence.notifications.unreadCount.bind(
          persistence.notifications,
        ),
        markRead: persistence.notifications.markRead.bind(
          persistence.notifications,
        ),
      },
      clock,
      new RecordingPushPort(),
    );
    await persistence.transactions.run((tx) =>
      service.notify(tx, {
        userIds: [1],
        type: NotificationType.EventChanged,
        title: "Изменение",
        body: "Условия изменились",
      }),
    );
    const page = await service.list(1, {});
    assert.equal(page.total, 1);
    assert.equal(page.items[0].link, null);
    assert.equal(page.items[0].payload, null);
  });

  it("напоминания содержат относительный срок и публичное место без часов", () => {
    for (const type of [
      NotificationType.EventReminder24h,
      NotificationType.EventReminder1h,
    ]) {
      assert.equal(
        notificationText(type, {
          eventTitle: "Бег",
          startsAt: "2026-10-19T12:00:00.000Z",
          location: "Онлайн",
        }).body,
        `Мероприятие «Бег» начнётся ${type === NotificationType.EventReminder24h ? "завтра" : "через час"}. Место: Онлайн`,
      );
      assert.throws(
        () => notificationText(type, { eventTitle: "Бег" }),
        /время начала и место/,
      );
    }
  });

  it("покрывает каждый тип коротким русским текстом и сохраняет причину", () => {
    for (const type of Object.values(NotificationType)) {
      const text = notificationText(type, {
        eventTitle: "Футбол в субботу",
        reason: "Дождь",
        startsAt: "2026-10-19T12:00:00.000Z",
        location: "Онлайн",
      });
      assert.ok(text.title.length > 0);
      assert.match(text.body, /[А-Яа-яЁё]/);
      if (
        type === NotificationType.PublicProfileApproved ||
        type === NotificationType.PublicProfileHidden
      ) {
        assert.doesNotMatch(text.body, /Футбол в субботу/);
      } else if (type === NotificationType.PostHidden) {
        assert.match(text.body, /Дождь/);
      } else if (type === NotificationType.PostPublished) {
        assert.match(text.body, /Футбол в субботу/);
      } else {
        assert.match(text.body, /«Футбол в субботу»/);
      }
      assert.doesNotMatch(text.body, /undefined|null/);
    }
    assert.deepEqual(
      notificationText(NotificationType.PublicProfileApproved, {
        eventTitle: "",
      }),
      {
        title: "Карточка одобрена",
        body: "Ваш публичный профиль одобрен для блока участников сообщества",
      },
    );
    assert.deepEqual(
      notificationText(NotificationType.PublicProfileHidden, {
        eventTitle: "",
        reason: "Нет подтверждённого участия",
      }),
      {
        title: "Карточка скрыта",
        body: "Ваша карточка скрыта из блока участников сообщества: Нет подтверждённого участия",
      },
    );
    assert.equal(
      notificationText(NotificationType.ParticipationConfirmed, {
        eventTitle: "Футбол в субботу",
      }).body,
      "Вашу заявку на «Футбол в субботу» приняли",
    );
    for (const type of [
      NotificationType.PostHidden,
      NotificationType.ParticipationRejected,
      NotificationType.ParticipationRemoved,
      NotificationType.EventCancelled,
      NotificationType.EventModerated,
      NotificationType.EventEditedByModerator,
      NotificationType.PublicProfileHidden,
    ]) {
      assert.match(
        notificationText(type, { eventTitle: "Бег", reason: "Дождь" }).body,
        /: Дождь$/,
      );
    }
  });
});

describe("HTTP: личные уведомления без PostgreSQL", () => {
  let app: INestApplication;
  let base: string;
  let accountSequence = 0;
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  const notifications = new NotificationsService(
    persistence.notifications,
    clock,
    new RecordingPushPort(),
  );
  const admin = {
    login: "root.notifications",
    password: "Notifications-test-2026!",
  };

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
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await response.text();
    return { status: response.status, body: raw ? JSON.parse(raw) : undefined };
  }

  async function register() {
    const login = `notifications-${++accountSequence}`;
    const response = await call("POST", "/register", undefined, {
      login,
      name: login,
      password: "Notifications-test-2026!",
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return {
      id: (await persistence.users.findByLogin(login))!.id,
      token: String(response.body.access_token),
    };
  }

  async function send(userIds: number[], title: string) {
    await persistence.transactions.run((tx) =>
      notifications.notify(tx, {
        userIds,
        type: NotificationType.EventChanged,
        title,
        body: "Изменилось время встречи",
        link: "/events/17",
        payload: { eventId: 17 },
      }),
    );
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
              ADMIN_LOGIN: admin.login,
              ADMIN_PASSWORD: admin.password,
              NODE_ENV: "test",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        AuthModule,
        NotificationsModule,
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

  it("требует JWT на всех трёх эндпоинтах", async () => {
    for (const [method, path] of [
      ["GET", "/me/notifications"],
      ["GET", "/me/notifications/unread-count"],
      ["POST", "/me/notifications/read"],
    ]) {
      assert.equal((await call(method, path)).status, 401);
      assert.equal((await call(method, path, "invalid-token")).status, 401);
    }
  });

  it("возвращает только свои данные, сортирует стабильно и разбивает на страницы", async () => {
    const owner = await register();
    const other = await register();
    await send([owner.id], "Первое");
    await send([other.id], "Чужое");
    await send([owner.id], "Второе");
    await send([owner.id], "Третье");
    const response = await call(
      "GET",
      "/me/notifications?page=2&limit=1",
      owner.token,
    );
    assert.equal(response.status, 200);
    const page = response.body as NotificationListDto;
    assert.equal(page.total, 3);
    assert.equal(page.page, 2);
    assert.equal(page.limit, 1);
    assert.equal(page.items[0].title, "Второе");
    assert.equal(page.items[0].readAt, null);
    assert.equal(page.items[0].createdAt, clock.now().toISOString());
    assert.deepEqual(
      Object.keys(page.items[0]).sort(),
      [
        "id",
        "type",
        "title",
        "body",
        "link",
        "payload",
        "readAt",
        "createdAt",
      ].sort(),
    );
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", owner.token)).body,
      { count: 3 },
    );
    const empty = await call("GET", "/me/notifications?page=20", other.token);
    assert.equal(empty.body.total, 1);
    assert.deepEqual(empty.body.items, []);
  });

  it("читает свои выбранные и все, игнорирует чужие ids и не меняет дату повторно", async () => {
    const owner = await register();
    const other = await register();
    await send([owner.id], "Первое");
    await send([other.id], "Чужое");
    await send([owner.id], "Второе");
    const mine = (await call("GET", "/me/notifications", owner.token))
      .body as NotificationListDto;
    const theirs = (await call("GET", "/me/notifications", other.token))
      .body as NotificationListDto;
    const selected = mine.items[0].id;
    const mark = await call("POST", "/me/notifications/read", owner.token, {
      ids: [selected, theirs.items[0].id, 2147483647],
    });
    assert.equal(mark.status, 204);
    assert.equal(mark.body, undefined);
    const readAt = (await call("GET", "/me/notifications", owner.token)).body
      .items[0].readAt;
    assert.equal(new Date(readAt).toISOString(), readAt);
    await call("POST", "/me/notifications/read", owner.token, {
      ids: [selected],
    });
    assert.equal(
      (await call("GET", "/me/notifications", owner.token)).body.items[0]
        .readAt,
      readAt,
    );
    const unread = await call(
      "GET",
      "/me/notifications?unreadOnly=true",
      owner.token,
    );
    assert.equal(unread.body.total, 1);
    assert.equal(unread.body.items[0].title, "Первое");
    assert.equal(
      (await call("GET", "/me/notifications?unreadOnly=false", owner.token))
        .body.total,
      2,
    );
    await call("POST", "/me/notifications/read", owner.token, { ids: [] });
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", owner.token)).body,
      { count: 1 },
    );
    assert.equal(
      (await call("POST", "/me/notifications/read", owner.token)).status,
      204,
    );
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", owner.token)).body,
      { count: 0 },
    );
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", other.token)).body,
      { count: 1 },
    );
    assert.equal(
      (await call("POST", "/me/notifications/read", other.token, {})).status,
      204,
    );
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", other.token)).body,
      { count: 0 },
    );
  });

  it("отклоняет неверные фильтры и ids без прочтения всех уведомлений", async () => {
    const owner = await register();
    await send([owner.id], "Не прочитано");
    for (const query of [
      "page=0",
      "page=1.5",
      "limit=101",
      "limit=0",
      "unreadOnly=1",
      "unreadOnly=no",
      "unreadOnly=",
      "unreadOnly=true&unreadOnly=false",
    ]) {
      const response = await call(
        "GET",
        `/me/notifications?${query}`,
        owner.token,
      );
      assert.equal(response.status, 400, query);
    }
    for (const ids of [
      null,
      "1",
      [0],
      [-1],
      [1.5],
      ["1"],
      [1, 1],
      [2147483648],
      Array.from({ length: 101 }, (_, i) => i + 1),
    ]) {
      assert.equal(
        (await call("POST", "/me/notifications/read", owner.token, { ids }))
          .status,
        400,
        JSON.stringify(ids),
      );
    }
    assert.equal(
      (
        await call("POST", "/me/notifications/read", owner.token, {
          unexpected: true,
        })
      ).status,
      400,
    );
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", owner.token)).body,
      { count: 1 },
    );
  });

  it("разрешает JWT организации, даже пока она ожидает модерации", async () => {
    const response = await call("POST", "/register/organization", undefined, {
      login: "club.notifications",
      password: "Notifications-test-2026!",
      name: "Организатор",
      organization: {
        name: "Клуб уведомлений",
        description: "Клуб для проверки личных уведомлений",
        sportIds: [1],
      },
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    const account =
      (await persistence.users.findByLogin("club.notifications"))!;
    await send([account.id], "Для организации");
    const token = String(response.body.access_token);
    const page = await call("GET", "/me/notifications", token);
    assert.equal(page.status, 200);
    assert.equal(page.body.total, 1);
    assert.deepEqual(
      (await call("GET", "/me/notifications/unread-count", token)).body,
      { count: 1 },
    );
    assert.equal(
      (await call("POST", "/me/notifications/read", token, {})).status,
      204,
    );
  });

  it("разрешает JWT администратора с изоляцией от участников", async () => {
    const response = await call("POST", "/login", undefined, admin);
    assert.equal(response.status, 200);
    const account = (await persistence.users.findByLogin(admin.login))!;
    await send([account.id], "Для администратора");
    const token = String(response.body.access_token);
    const page = await call("GET", "/me/notifications", token);
    assert.equal(page.status, 200);
    assert.equal(page.body.total, 2);
    const items = (page.body as NotificationListDto).items;
    assert.equal(
      items.filter((item) => item.title === "Для администратора").length,
      1,
    );
    const application = items.find(
      (item) => item.title === "Заявка организации на модерацию",
    );
    assert.ok(application);
    const organizationAccount =
      await persistence.users.findByLogin("club.notifications");
    assert.ok(organizationAccount);
    const organization = await persistence.organizations.findByAccountId(
      organizationAccount.id,
    );
    assert.ok(organization);
    assert.equal(application.type, NotificationType.ApplicationReceived);
    assert.equal(application.title, "Заявка организации на модерацию");
    assert.deepEqual(application.payload, { organizationId: organization.id });
    assert.equal(application.link, null);
    assert.match(application.body, /Клуб уведомлений/);
    assert.equal(
      (await call("POST", "/me/notifications/read", token, {})).status,
      204,
    );
  });
});
