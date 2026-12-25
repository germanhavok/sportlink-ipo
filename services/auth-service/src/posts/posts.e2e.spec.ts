import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { configureApp } from "../app.setup";
import { TEST_AUTH_CONFIG, TEST_SPORTS } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { PostsModule } from "./posts.module";
import { PostDto, PostPageDto } from "../social/social.dto";
import { PostStatus } from "../social/post.entity";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
describe("HTTP author posts", () => {
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  let app: INestApplication;
  let base: string;
  let author: { id: number; token: string },
    visitor: { id: number; token: string },
    organization: { id: number; token: string };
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
      body: text ? JSON.parse(text) : undefined,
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
    return {
      id: (await persistence.users.findByLogin(login))!.id,
      token: response.body.access_token,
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
              ADMIN_LOGIN: "posts-admin",
              ADMIN_PASSWORD: "test-password-123",
            }),
          ],
        }),
        InMemoryPersistenceModule.register(persistence),
        PostsModule,
      ],
    })
    class TestAppModule {}
    app = await NestFactory.create(TestAppModule, { logger: false });
    configureApp(app);
    await app.listen(0, "127.0.0.1");
    base = await app.getUrl();
    author = await register("posts-author");
    visitor = await register("posts-visitor");
    await persistence.profiles.saveProfile(
      author.id,
      { isPublic: true },
      clock.now(),
    );
    const org = await call<{ access_token: string }>(
      "POST",
      "/register/organization",
      undefined,
      {
        login: "posts-club",
        password: "test-password-123",
        name: "Представитель",
        organization: {
          name: "Клуб",
          description: "Спортивный клуб",
          sportIds: [1],
        },
      },
    );
    assert.equal(org.status, 201, JSON.stringify(org.body));
    organization = {
      id: (await persistence.users.findByLogin("posts-club"))!.id,
      token: org.body.access_token,
    };
  });
  after(async () => {
    await app?.close();
  });

  it("requires authentication and a public/approved publisher; validates text and photo", async () => {
    assert.equal(
      (await call("POST", "/posts", undefined, { text: "Привет" })).status,
      401,
    );
    assert.equal(
      (await call("POST", "/posts", visitor.token, { text: "Привет" })).status,
      403,
    );
    assert.equal(
      (await call("POST", "/posts", organization.token, { text: "Привет" }))
        .status,
      403,
    );
    for (const body of [
      {},
      { text: "  " },
      { photoBase64: "" },
      { photoBase64: "invalid" },
      { text: "x".repeat(5001) },
      { text: null },
      { photoBase64: null },
    ]) {
      assert.equal(
        (await call("POST", "/posts", author.token, body)).status,
        400,
        JSON.stringify(body).slice(0, 80),
      );
    }
    assert.equal(
      (
        await call("POST", "/posts", author.token, {
          photoBase64: Buffer.alloc(1048577).toString("base64"),
        })
      ).status,
      400,
    );
    assert.equal(
      (await call("POST", "/posts", author.token, { text: "x".repeat(5000) }))
        .status,
      201,
    );
  });
  it("supports photo-only and text+photo, public bytes with no-store and stable pagination", async () => {
    const first = await call<PostDto>("POST", "/posts", author.token, {
      photoBase64: PNG,
    });
    const second = await call<PostDto>("POST", "/posts", author.token, {
      text: "  Вместе гуляем  ",
      photoBase64: PNG,
    });
    assert.equal(first.status, 201);
    assert.equal(first.body.text, "");
    assert.equal(second.status, 201);
    assert.equal(second.body.text, "Вместе гуляем");
    assert.equal(second.body.author.profileUrl, `/people/${author.id}`);
    const photo = await fetch(`${base}${first.body.photoUrl}`);
    assert.equal(photo.status, 200);
    assert.equal(photo.headers.get("content-type"), "image/png");
    assert.equal(photo.headers.get("cache-control"), "no-store");
    assert.equal(photo.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(
      Buffer.from(await photo.arrayBuffer()),
      Buffer.from(PNG, "base64"),
    );
    const page = await call<PostPageDto>(
      "GET",
      `/authors/${author.id}/posts?limit=1`,
    );
    assert.deepEqual(page.body.items, [second.body]);
    assert.equal(page.body.nextCursor, second.body.id);
    const next = await call<PostPageDto>(
      "GET",
      `/authors/${author.id}/posts?limit=1&beforeId=${page.body.nextCursor}`,
    );
    assert.equal(next.body.items[0].id, first.body.id);
    assert.equal("photo" in next.body.items[0], false);
    for (const query of ["limit=0", "limit=101", "beforeId=0", "beforeId=abc"])
      assert.equal(
        (await call("GET", `/authors/${author.id}/posts?${query}`)).status,
        400,
      );
    assert.equal(
      (await call("GET", `/authors/${visitor.id}/posts`)).status,
      404,
    );
  });
  it("only author deletes, including hidden posts; deletion clears bytes and denies every public route", async () => {
    const created = await call<PostDto>("POST", "/posts", author.token, {
      text: "Удаляем",
      photoBase64: PNG,
    });
    const id = created.body.id;
    assert.equal(
      (await call("DELETE", `/posts/${id}`, visitor.token)).status,
      403,
    );
    const stored = persistence.store.state.posts.find(
      (post) => post.id === id,
    )!;
    stored.status = PostStatus.Hidden;
    assert.equal((await call("GET", `/posts/${id}`)).status, 404);
    assert.equal((await fetch(`${base}/api/v1/posts/${id}/photo`)).status, 404);
    for (let n = 0; n < 2; n++)
      assert.equal(
        (await call("DELETE", `/posts/${id}`, author.token)).status,
        204,
      );
    assert.equal(stored.photo, null);
    assert.equal(stored.text, "");
    assert.equal(stored.status, PostStatus.Deleted);
    assert.equal((await call("GET", `/posts/${id}`)).status, 404);
    assert.equal((await fetch(`${base}/api/v1/posts/${id}/photo`)).status, 404);
    const page = await call<PostPageDto>("GET", `/authors/${author.id}/posts`);
    assert.ok(!page.body.items.some((post) => post.id === id));
  });
  it("immediately protects posts and photos when profile becomes private", async () => {
    const created = await call<PostDto>("POST", "/posts", author.token, {
      photoBase64: PNG,
    });
    await persistence.profiles.saveProfile(
      author.id,
      { isPublic: false },
      clock.now(),
    );
    assert.equal((await call("GET", `/posts/${created.body.id}`)).status, 404);
    assert.equal((await fetch(`${base}${created.body.photoUrl}`)).status, 404);
    assert.equal(
      (await call("GET", `/authors/${author.id}/posts`)).status,
      404,
    );
    assert.equal(
      (await call("DELETE", `/posts/${created.body.id}`, author.token)).status,
      204,
    );
    await persistence.profiles.saveProfile(
      author.id,
      { isPublic: true },
      clock.now(),
    );
  });
  it("approved organizations publish with organization name and route", async () => {
    const org = persistence.store.state.organizations.find(
      (item) => item.accountId === organization.id,
    )!;
    org.status = OrganizationStatus.Approved;
    const created = await call<PostDto>("POST", "/posts", organization.token, {
      text: "Приходите в клуб",
    });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body.author, {
      id: organization.id,
      name: "Клуб",
      kind: "organization",
      organizationId: org.id,
      profileUrl: `/organizations/${org.id}`,
    });
    org.status = OrganizationStatus.Rejected;
    assert.equal((await call("GET", `/posts/${created.body.id}`)).status, 404);
  });
  it("rolls back publication if fanout fails", async () => {
    const runner = app.get<TransactionRunner>(TRANSACTION_RUNNER);
    const run = runner.run.bind(runner);
    const count = persistence.store.state.posts.length;
    runner.run = (work) =>
      run(async (tx) => {
        tx.subscriptions.notifyFollowers = async () => {
          throw new Error("fanout failure");
        };
        return work(tx);
      });
    try {
      assert.equal(
        (await call("POST", "/posts", author.token, { text: "Не сохранится" }))
          .status,
        500,
      );
      assert.equal(persistence.store.state.posts.length, count);
    } finally {
      runner.run = run;
    }
  });
});
