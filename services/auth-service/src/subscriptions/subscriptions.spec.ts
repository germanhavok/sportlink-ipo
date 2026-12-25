import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EntityManager } from "typeorm";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { NotificationType } from "../notifications/notification.entity";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { AuthorsService } from "../social/authors.service";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { AuthorDto } from "../social/social.dto";
import {
  InMemorySubscriptionsRepository,
  SubscriptionsStore,
} from "./in-memory-subscriptions.repository";
import { SubscriptionsService } from "./subscriptions.service";
import { TypeOrmSubscriptionsRepository } from "./typeorm-subscriptions.repository";
import { UserRole } from "../users/user-role.enum";

const now = new Date("2026-10-20T12:00:00Z");
const author: AuthorDto = {
  id: 2,
  name: "Автор",
  kind: "user",
  organizationId: null,
  profileUrl: "/people/2",
};
const actor: AuthenticatedUser = {
  id: 1,
  role: UserRole.User,
  sessionId: "test",
};

function post(
  id: number,
  authorUserId = 2,
  status = PostStatus.Published,
): AuthorPost {
  return {
    id,
    authorUserId,
    status,
    text: `Секрет ${id}`,
    photo: Buffer.from("photo"),
    photoMime: "image/jpeg",
    createdAt: now,
    hiddenReason: null,
    hiddenByUserId: null,
    hiddenAt: null,
    deletedAt: null,
  };
}

function fixture() {
  const state: SubscriptionsStore = {
    posts: [],
    subscriptions: [],
    users: [
      { id: 1, name: "Читатель", role: UserRole.User },
      { id: 2, name: "Автор", role: UserRole.User },
      { id: 3, name: "Закрытый автор", role: UserRole.User },
      { id: 4, name: "Аккаунт", role: UserRole.Organization },
      { id: 5, name: "Не одобрен", role: UserRole.Organization },
    ],
    userProfiles: [
      { userId: 2, isPublic: true },
      { userId: 3, isPublic: false },
    ],
    organizations: [
      {
        id: 14,
        accountId: 4,
        name: "Клуб",
        status: OrganizationStatus.Approved,
      },
      {
        id: 15,
        accountId: 5,
        name: "Кандидат",
        status: OrganizationStatus.Pending,
      },
    ],
    notifications: [],
    notificationSequence: 0,
  };
  const repository = new InMemorySubscriptionsRepository(() => state);
  const authors = {
    async findPublic(id: number) {
      if (id === 2 && state.userProfiles[0].isPublic) return author;
      if (id === 4)
        return {
          id,
          name: "Клуб",
          kind: "organization",
          organizationId: 14,
          profileUrl: "/organizations/14",
        };
      throw ApiException.notFound("Публичный профиль не найден");
    },
  } as AuthorsService;
  return {
    state,
    repository,
    service: new SubscriptionsService(repository, authors, { now: () => now }),
  };
}

describe("Подписки и лента", () => {
  it("список своих подписок сохраняет недоступных авторов без раскрытия закрытых данных", async () => {
    const { service, repository, state } = fixture();
    for (const id of [2, 3, 4, 5]) await repository.follow(actor.id, id, now);
    await repository.follow(99, 2, now);
    const first = await service.listFollowing({ limit: 2 }, actor);
    assert.deepEqual(
      first.items.map((item) => item.id),
      [5, 4],
    );
    assert.equal(first.nextCursor, 4);
    assert.deepEqual(first.items[0], {
      id: 5,
      name: "Автор больше недоступен",
      kind: "user",
      organizationId: null,
      profileUrl: "/people/5",
      available: false,
    });
    assert.equal(first.items[1].name, "Клуб");
    assert.equal(first.items[1].available, true);
    const second = await service.listFollowing(
      { limit: 2, beforeId: 4 },
      actor,
    );
    assert.deepEqual(
      second.items.map((item) => item.id),
      [3, 2],
    );
    assert.equal(second.nextCursor, null);
    assert.equal(second.items[0].name, "Автор больше недоступен");
    assert.equal(second.items[0].available, false);
    state.userProfiles[0].isPublic = false;
    assert.deepEqual(await service.status(2, actor), { subscribed: true });
    assert.deepEqual(await service.status(2, { ...actor, id: 20 }), {
      subscribed: false,
    });
    await service.unfollow(3, actor);
    await service.unfollow(5, actor);
    assert.deepEqual(
      (await service.listFollowing({}, actor)).items.map((item) => item.id),
      [4, 2],
    );
    for (const role of [UserRole.Admin, UserRole.Organization]) {
      await assert.rejects(
        service.listFollowing({}, { ...actor, role }),
        (error: ApiException) => error.getStatus() === 403,
      );
    }
  });

  it("подписывает идемпотентно, запрещает себя, непубличных авторов и роли организаций/админа", async () => {
    const { service, state } = fixture();
    assert.deepEqual(await service.status(2, actor), { subscribed: false });
    assert.deepEqual(await service.follow(2, actor), { subscribed: true });
    await service.follow(2, actor);
    assert.equal(state.subscriptions.length, 1);
    assert.deepEqual(await service.status(2, actor), { subscribed: true });
    await assert.rejects(
      service.follow(1, actor),
      (e: ApiException) => e.getStatus() === 400,
    );
    for (const id of [3, 5, 999]) {
      await assert.rejects(
        service.follow(id, actor),
        (e: ApiException) => e.getStatus() === 404,
      );
    }
    for (const role of [UserRole.Organization, UserRole.Admin]) {
      await assert.rejects(
        service.follow(2, { ...actor, role }),
        (e: ApiException) => e.getStatus() === 403,
      );
      await assert.rejects(
        service.unfollow(2, { ...actor, role }),
        (e: ApiException) => e.getStatus() === 403,
      );
    }
    await service.follow(4, actor);
    assert.equal(state.subscriptions.length, 2);
  });

  it("отписывает идемпотентно, даже если автор сделал профиль закрытым", async () => {
    const { service, state } = fixture();
    await service.follow(2, actor);
    state.userProfiles[0].isPublic = false;
    await service.unfollow(2, actor);
    await service.unfollow(2, actor);
    await service.unfollow(999, actor);
    assert.equal(state.subscriptions.length, 0);
  });

  it("показывает только подписки и публичные посты/авторов, без фото-байтов и внутренних полей", async () => {
    const { repository, service, state } = fixture();
    for (const id of [2, 3, 4, 5]) await repository.follow(1, id, now);
    state.posts.push(
      post(1),
      post(2, 4),
      post(3, 2, PostStatus.Hidden),
      post(4, 2, PostStatus.Deleted),
      post(5, 3),
      post(6, 5),
      post(7, 1),
      post(8),
    );
    const first = await service.feed({ limit: 2 }, actor);
    assert.deepEqual(
      first.items.map((p) => p.id),
      [8, 2],
    );
    assert.equal(first.nextCursor, 2);
    assert.equal(first.items[1].author.name, "Клуб");
    assert.equal(first.items[1].author.profileUrl, "/organizations/14");
    assert.deepEqual(Object.keys(first.items[0]).sort(), [
      "author",
      "createdAt",
      "id",
      "photoUrl",
      "text",
    ]);
    state.posts.push(post(9));
    const second = await service.feed(
      { limit: 2, beforeId: first.nextCursor! },
      actor,
    );
    assert.deepEqual(
      second.items.map((p) => p.id),
      [1],
    );
    assert.equal(second.nextCursor, null);
    assert.deepEqual(await service.feed({}, { ...actor, id: 99 }), {
      items: [],
      nextCursor: null,
    });
    state.userProfiles[0].isPublic = false;
    assert.deepEqual(
      (await service.feed({}, actor)).items.map((p) => p.id),
      [2],
    );
  });

  it("отправляет каждому текущему подписчику одно уведомление без текста/фото поста", async () => {
    const { repository, state } = fixture();
    await repository.follow(1, 2, now);
    await repository.follow(1, 2, now);
    await repository.follow(3, 2, now);
    await repository.follow(4, 2, now);
    await repository.unfollow(4, 2);
    await repository.follow(5, 4, now);
    await repository.notifyFollowers(post(11), author);
    assert.deepEqual(
      state.notifications.map((n) => n.userId),
      [1, 3],
    );
    for (const notification of state.notifications) {
      assert.equal(notification.type, NotificationType.PostPublished);
      assert.equal(notification.link, "/posts/11");
      assert.deepEqual(notification.payload, { postId: 11, authorUserId: 2 });
      assert.doesNotMatch(JSON.stringify(notification), /Секрет|photo/);
    }
  });
});

describe("SQL подписок", () => {
  function sqlFixture(result: unknown[] = []) {
    const calls: { sql: string; params: unknown[] }[] = [];
    const manager = {
      async query(sql: string, params: unknown[]) {
        calls.push({ sql, params });
        return result;
      },
    } as unknown as EntityManager;
    return { calls, repository: new TypeOrmSubscriptionsRepository(manager) };
  }

  it("одним запросом читает только свои подписки и возвращает заглушки недоступных авторов", async () => {
    const { repository, calls } = sqlFixture([
      {
        id: 5,
        available: false,
        name: null,
        role: "user",
        organization_id: null,
      },
      {
        id: 4,
        available: true,
        name: "Клуб",
        role: "organization",
        organization_id: 14,
      },
      {
        id: 3,
        available: false,
        name: null,
        role: "user",
        organization_id: null,
      },
    ]);
    const rows = await repository.listFollowing(1, { beforeId: 10, limit: 2 });
    assert.equal(calls.length, 1);
    assert.match(calls[0].sql, /WHERE subscription.follower_user_id = \$1/);
    assert.match(calls[0].sql, /subscription.author_user_id < \$2/);
    assert.match(
      calls[0].sql,
      /ORDER BY subscription.author_user_id DESC LIMIT \$3/,
    );
    assert.deepEqual(calls[0].params, [1, 10, 3]);
    assert.deepEqual(rows[0], {
      id: 5,
      available: false,
      name: "Автор больше недоступен",
      kind: "user",
      organizationId: null,
      profileUrl: "/people/5",
    });
    assert.equal(rows[1].profileUrl, "/organizations/14");
    assert.equal(rows[2].available, false);
  });

  it("одним INSERT SELECT уведомляет всех подписчиков в текущей транзакции", async () => {
    const { repository, calls } = sqlFixture();
    await repository.notifyFollowers(post(12), author);
    assert.equal(calls.length, 1);
    assert.match(
      calls[0].sql,
      /INSERT INTO notifications[\s\S]*SELECT follower_user_id[\s\S]*FROM author_subscriptions/,
    );
    assert.equal(calls[0].params[0], 2);
    assert.equal(calls[0].params[1], "post_published");
    assert.equal(calls[0].params[4], "/posts/12");
    assert.doesNotMatch(JSON.stringify(calls[0].params), /Секрет|photo/);
  });

  it("получает ленту одним запросом с фильтрами приватности и keyset", async () => {
    const { repository, calls } = sqlFixture([
      {
        id: 10,
        text: "Текст",
        photo_mime: null,
        created_at: now,
        author_id: 4,
        author_role: "organization",
        author_name: "Скрытый login",
        organization_id: 14,
        organization_name: "Клуб",
      },
    ]);
    const rows = await repository.feed(1, { beforeId: 20, limit: 2 });
    assert.equal(calls.length, 1);
    assert.match(calls[0].sql, /JOIN author_subscriptions/);
    assert.match(calls[0].sql, /post.status = 'published'/);
    assert.match(calls[0].sql, /profile.is_public = true/);
    assert.match(calls[0].sql, /organization.status = 'approved'/);
    assert.match(calls[0].sql, /post.id < \$2/);
    assert.match(calls[0].sql, /ORDER BY post.id DESC LIMIT \$3/);
    assert.doesNotMatch(calls[0].sql, /post\.photo(?:,|\s)/);
    assert.deepEqual(calls[0].params, [1, 20, 3]);
    assert.equal(rows[0].author.name, "Клуб");
    assert.equal(rows[0].photoUrl, null);
  });

  it("повторная подписка опирается на уникальность пары в БД", async () => {
    const { repository, calls } = sqlFixture();
    await repository.follow(1, 2, now);
    assert.match(
      calls[0].sql,
      /ON CONFLICT \(follower_user_id, author_user_id\) DO NOTHING/,
    );
    assert.deepEqual(calls[0].params, [1, 2, now]);
  });
});
