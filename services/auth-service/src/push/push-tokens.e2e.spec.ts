import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { QueryFailedError } from "typeorm";
import { configureApp } from "../app.setup";
import { AuthModule } from "../auth/auth.module";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import {
  TransactionalRepositories,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { decodeJwtPayload, TEST_AUTH_CONFIG } from "../testing/fixtures";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistenceModule,
} from "../testing/in-memory-persistence";
import { UserRole } from "../users/user-role.enum";
import { PushModule } from "./push.module";
import { PushTokensRepository } from "./push-tokens.repository";
import {
  PUSH_TOKEN_CONFLICT_MESSAGE,
  PushTokensService,
} from "./push-tokens.service";

describe("HTTP: пуш-токен текущей сессии без PostgreSQL", () => {
  let app: INestApplication;
  let base: string;
  let accountSequence = 0;
  const persistence = createInMemoryPersistence(new FakeClock());
  const password = "Push-tokens-test-2026!";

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
    const login = `push-${++accountSequence}`;
    const response = await call("POST", "/register", undefined, {
      login,
      name: login,
      password,
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return { login, token: String(response.body.access_token) };
  }

  async function login(name: string): Promise<string> {
    const response = await call("POST", "/login", undefined, {
      login: name,
      password,
    });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return String(response.body.access_token);
  }

  function sessionId(token: string): string {
    return String(decodeJwtPayload(token).sid);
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
        PushModule,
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

  it("требует JWT на всех методах", async () => {
    for (const method of ["GET", "PUT", "DELETE"]) {
      assert.equal((await call(method, "/me/push-token")).status, 401);
      assert.equal(
        (
          await call(
            method,
            "/me/push-token",
            "invalid-token",
            method === "PUT" ? { token: "t" } : undefined,
          )
        ).status,
        401,
      );
    }
  });

  it("сохраняет, заменяет и удаляет токен своей сессии", async () => {
    const { token } = await register();
    assert.deepEqual((await call("GET", "/me/push-token", token)).body, {
      token: null,
    });
    const put = await call("PUT", "/me/push-token", token, { token: "t1" });
    assert.equal(put.status, 204);
    assert.equal(put.body, undefined);
    assert.deepEqual((await call("GET", "/me/push-token", token)).body, {
      token: "t1",
    });
    assert.equal(
      (await call("PUT", "/me/push-token", token, { token: "  t2  " })).status,
      204,
    );
    assert.deepEqual((await call("GET", "/me/push-token", token)).body, {
      token: "t2",
    });
    const removed = await call("DELETE", "/me/push-token", token);
    assert.equal(removed.status, 204);
    assert.deepEqual((await call("GET", "/me/push-token", token)).body, {
      token: null,
    });
    assert.equal((await call("DELETE", "/me/push-token", token)).status, 204);
  });

  it("отклоняет пустой, нестроковый и слишком длинный токен", async () => {
    const { token } = await register();
    for (const body of [
      { token: "" },
      { token: "   " },
      { token: 1 },
      { token: null },
      {},
      { token: "x".repeat(4097) },
      { token: "t", extra: true },
    ]) {
      assert.equal(
        (await call("PUT", "/me/push-token", token, body)).status,
        400,
        JSON.stringify(body).slice(0, 80),
      );
    }
    assert.deepEqual((await call("GET", "/me/push-token", token)).body, {
      token: null,
    });
  });

  it("тот же токен в новом входе отвязывается от прежней сессии", async () => {
    const account = await register();
    const first = account.token;
    assert.equal(
      (await call("PUT", "/me/push-token", first, { token: "shared" })).status,
      204,
    );
    const second = await login(account.login);
    assert.notEqual(sessionId(first), sessionId(second));
    assert.equal(
      (await call("PUT", "/me/push-token", second, { token: "shared" })).status,
      204,
    );
    assert.deepEqual((await call("GET", "/me/push-token", first)).body, {
      token: null,
    });
    assert.deepEqual((await call("GET", "/me/push-token", second)).body, {
      token: "shared",
    });
  });

  it("токен другого пользователя переходит к новой сессии, а не дублируется", async () => {
    const owner = await register();
    const other = await register();
    await call("PUT", "/me/push-token", owner.token, { token: "device" });
    await call("PUT", "/me/push-token", other.token, { token: "device" });
    assert.equal(
      await persistence.pushTokens.findBySession(sessionId(owner.token)),
      null,
    );
    const moved = await persistence.pushTokens.findBySession(
      sessionId(other.token),
    );
    assert.equal(moved?.token, "device");
    assert.equal(
      moved?.userId,
      (await persistence.users.findByLogin(other.login))!.id,
    );
  });

  it("выход удаляет токен сессии и не трогает другие сессии", async () => {
    const account = await register();
    const other = await login(account.login);
    await call("PUT", "/me/push-token", account.token, { token: "logout-1" });
    await call("PUT", "/me/push-token", other, { token: "logout-2" });
    const sid = sessionId(account.token);
    assert.equal(
      (await persistence.pushTokens.findBySession(sid))?.token,
      "logout-1",
    );
    assert.equal((await call("POST", "/logout", account.token)).status, 204);
    assert.equal(await persistence.pushTokens.findBySession(sid), null);
    assert.ok((await persistence.sessions.findById(sid))?.revokedAt);
    assert.equal(
      (await call("GET", "/me/push-token", account.token)).status,
      401,
    );
    assert.deepEqual((await call("GET", "/me/push-token", other)).body, {
      token: "logout-2",
    });
  });
});

describe("PushTokensService", () => {
  const user: AuthenticatedUser = {
    id: 1,
    role: UserRole.User,
    sessionId: "00000000-0000-4000-8000-000000000001",
  };

  function serviceWithUpsertError(error: unknown): PushTokensService {
    const tokens = {
      upsert: async () => {
        throw error;
      },
    } as unknown as PushTokensRepository;
    const transactions: TransactionRunner = {
      run: (work) =>
        work({ pushTokens: tokens } as unknown as TransactionalRepositories),
    };
    return new PushTokensService(tokens, transactions, new FakeClock());
  }

  it("превращает гонку уникальности токена в 409", async () => {
    const unique = new QueryFailedError("INSERT", [], {
      code: "23505",
    } as unknown as Error);
    await assert.rejects(
      serviceWithUpsertError(unique).register(user, { token: "t" }),
      (error: unknown) =>
        error instanceof ApiException &&
        error.getStatus() === 409 &&
        JSON.stringify(error.getResponse()).includes(
          PUSH_TOKEN_CONFLICT_MESSAGE,
        ),
    );
  });

  it("прочие ошибки пробрасывает как есть", async () => {
    const failure = new Error("БД недоступна");
    await assert.rejects(
      serviceWithUpsertError(failure).register(user, { token: "t" }),
      (error: unknown) => error === failure,
    );
  });
});
