import "reflect-metadata";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { DataSource } from "typeorm";
import { ENTITIES } from "../config/database.options";
import { MIGRATIONS } from "../migrations";
import { PostsSubscriptions1762001300000 } from "../migrations/1762001300000-PostsSubscriptions";
import { createTypeOrmRepositories } from "../persistence/typeorm-persistence";
import { PostStatus } from "./post.entity";

const url = process.env.AUTH_SOCIAL_TEST_DATABASE_URL;
test(
  "posts: реальная PostgreSQL, ограничения, атомарность, feed и откат миграции",
  { skip: !url },
  async () => {
    const target = new URL(url!);
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname));
    assert.ok(target.pathname.endsWith("_test"));
    assert.equal(target.search, "");
    const db = new DataSource({
      type: "postgres",
      url,
      entities: ENTITIES,
      migrations: MIGRATIONS,
      synchronize: false,
    });
    await db.initialize();
    try {
      await db.runMigrations();
      const ids: { id: number }[] = await db.query(
        `INSERT INTO users (login,name,password_hash,role) VALUES ($1,'Автор','test','user'),($2,'Читатель','test','user'),($3,'Модератор','test','admin') RETURNING id`,
        [randomUUID(), randomUUID(), randomUUID()],
      );
      const [authorId, readerId, moderatorId] = ids.map((x) => x.id);
      const repos = createTypeOrmRepositories(db.manager);
      await repos.profiles.saveProfile(
        authorId,
        { isPublic: true },
        new Date(),
      );
      await Promise.all([
        repos.subscriptions.follow(readerId, authorId, new Date()),
        repos.subscriptions.follow(readerId, authorId, new Date()),
      ]);
      assert.equal(
        (
          await db.query(
            `SELECT * FROM author_subscriptions WHERE follower_user_id=$1`,
            [readerId],
          )
        ).length,
        1,
      );
      await assert.rejects(
        db.query(
          `INSERT INTO author_subscriptions (follower_user_id,author_user_id) VALUES ($1,$1)`,
          [authorId],
        ),
      );
      await assert.rejects(
        db.query(
          `INSERT INTO posts (author_user_id,text,photo,photo_mime) VALUES ($1,'',decode(repeat('00',1048577),'hex'),'image/png')`,
          [authorId],
        ),
      );
      await assert.rejects(
        db.query(`INSERT INTO posts (author_user_id,text) VALUES ($1,' ')`, [
          authorId,
        ]),
      );
      const author = {
        id: authorId,
        name: "Автор",
        kind: "user" as const,
        organizationId: null,
        profileUrl: `/people/${authorId}`,
      };
      const post = await db.transaction(async (manager) => {
        const tx = createTypeOrmRepositories(manager);
        const p = await tx.posts.create({
          authorUserId: authorId,
          text: "Новость",
          photo: Buffer.from([1, 2]),
          photoMime: "image/png",
          createdAt: new Date(),
        });
        await tx.subscriptions.notifyFollowers(p, author);
        return p;
      });
      assert.equal(
        (await repos.subscriptions.feed(readerId, { limit: 10 }))[0].id,
        post.id,
      );
      assert.equal(
        (
          await repos.notifications.list({
            userId: readerId,
            unreadOnly: false,
            page: 1,
            limit: 20,
          })
        ).total,
        1,
      );
      assert.ok(await repos.posts.findPublicPhoto(post.id));
      await assert.rejects(
        db.transaction(async (manager) => {
          const tx = createTypeOrmRepositories(manager);
          const p = await tx.posts.create({
            authorUserId: authorId,
            text: "Откат",
            photo: null,
            photoMime: null,
            createdAt: new Date(),
          });
          await tx.subscriptions.notifyFollowers(p, author);
          throw new Error("rollback");
        }),
      );
      assert.equal(
        (await repos.subscriptions.feed(readerId, { limit: 10 })).length,
        1,
      );
      assert.equal(
        (
          await repos.notifications.list({
            userId: readerId,
            unreadOnly: false,
            page: 1,
            limit: 20,
          })
        ).total,
        1,
      );
      await db.transaction(async (manager) =>
        createTypeOrmRepositories(manager).postModeration.hide(
          post.id,
          moderatorId,
          "Нарушение правил",
          new Date(),
        ),
      );
      assert.equal(await repos.posts.findPublic(post.id), null);
      assert.equal(await repos.posts.findPublicPhoto(post.id), null);
      assert.equal((await repos.subscriptions.feed(readerId, {})).length, 0);
      assert.equal(
        (await repos.postModeration.list({ page: 1, limit: 20 })).items[0]
          .status,
        PostStatus.Hidden,
      );
      await repos.posts.deleteOwn(post.id, authorId, new Date());
      const deleted = await db.query(
        `SELECT photo, status FROM posts WHERE id=$1`,
        [post.id],
      );
      assert.equal(deleted[0].photo, null);
      assert.equal(deleted[0].status, "deleted");
      const runner = db.createQueryRunner();
      await runner.startTransaction();
      try {
        await new PostsSubscriptions1762001300000().down(runner);
        assert.equal(
          (await runner.query(`SELECT to_regclass('posts') AS t`))[0].t,
          null,
        );
        assert.equal(
          (
            await runner.query(
              `SELECT count(*)::int AS n FROM users WHERE id = ANY($1::int[])`,
              [ids.map((x) => x.id)],
            )
          )[0].n,
          3,
        );
        await new PostsSubscriptions1762001300000().up(runner);
        assert.ok(
          (await runner.query(`SELECT to_regclass('posts') AS t`))[0].t,
        );
      } finally {
        await runner.rollbackTransaction();
        await runner.release();
      }
    } finally {
      await db.destroy();
    }
  },
);
