import assert from "node:assert/strict";
import { ConfigService } from "@nestjs/config";
import { beforeEach, describe, it } from "node:test";
import {
  FakeClock,
  InMemoryPersistence,
  createInMemoryPersistence,
} from "../testing/in-memory-persistence";
import { UserRole } from "../users/user-role.enum";
import { UsersRepository } from "../users/users.repository";
import { AdminBootstrapService } from "./admin-bootstrap.service";
import { verifyPassword } from "./crypto";

function config(values: Record<string, string>): ConfigService {
  return { get: (name: string) => values[name] } as unknown as ConfigService;
}

function silent(service: AdminBootstrapService): AdminBootstrapService {
  const logger = {
    log: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };
  Object.assign(service, { logger });
  return service;
}

describe("AdminBootstrapService", () => {
  let persistence: InMemoryPersistence;
  const adminEnv = {
    ADMIN_LOGIN: " Root ",
    ADMIN_PASSWORD: "super-secret",
    ADMIN_NAME: "Главный",
  };

  beforeEach(() => {
    persistence = createInMemoryPersistence(new FakeClock());
  });

  it("без ADMIN_LOGIN/ADMIN_PASSWORD пропускает создание", async () => {
    const service = silent(
      new AdminBootstrapService(
        config({ ADMIN_LOGIN: "root" }),
        persistence.users,
      ),
    );
    assert.equal(await service.ensureAdmin(), "skipped");
    assert.equal(persistence.store.state.users.length, 0);
  });

  it("создаёт администратора с логином в нижнем регистре и хешем пароля; повторный старт ничего не меняет", async () => {
    const service = silent(
      new AdminBootstrapService(config(adminEnv), persistence.users),
    );
    assert.equal(await service.ensureAdmin(), "created");
    const [admin] = persistence.store.state.users;
    assert.deepEqual(
      { login: admin.login, name: admin.name, role: admin.role },
      { login: "root", name: "Главный", role: UserRole.Admin },
    );
    assert.equal(
      await verifyPassword("super-secret", admin.passwordHash),
      true,
    );
    assert.equal(await service.ensureAdmin(), "exists");
    assert.equal(persistence.store.state.users.length, 1);
  });

  it("не повышает права существующего аккаунта с тем же логином", async () => {
    await persistence.users.create({
      login: "root",
      name: "Обычный",
      passwordHash: "x",
      role: UserRole.User,
    });
    const service = silent(
      new AdminBootstrapService(config(adminEnv), persistence.users),
    );
    assert.equal(await service.ensureAdmin(), "conflict");
    assert.equal(persistence.store.state.users[0].role, UserRole.User);
  });

  it("отклоняет некорректные логин и пароль из окружения", async () => {
    const badLogin = silent(
      new AdminBootstrapService(
        config({ ...adminEnv, ADMIN_LOGIN: "root admin" }),
        persistence.users,
      ),
    );
    assert.equal(await badLogin.ensureAdmin(), "invalid");
    const badPassword = silent(
      new AdminBootstrapService(
        config({ ...adminEnv, ADMIN_PASSWORD: "short" }),
        persistence.users,
      ),
    );
    assert.equal(await badPassword.ensureAdmin(), "invalid");
    assert.equal(persistence.store.state.users.length, 0);
  });

  it("ошибка БД логируется и не роняет старт", async () => {
    const broken: UsersRepository = {
      findById: async () => null,
      findByLogin: async () => {
        throw new Error('relation "users" does not exist');
      },
      create: async () => {
        throw new Error("unreachable");
      },
      update: async () => {
        throw new Error("unreachable");
      },
      list: async () => ({ items: [], total: 0 }),
    };
    const service = silent(new AdminBootstrapService(config(adminEnv), broken));
    assert.equal(await service.ensureAdmin(), "failed");
    await service.onApplicationBootstrap();
  });
});
