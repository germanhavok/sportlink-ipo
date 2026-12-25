import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ApiException } from "../common/api-exception";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { NotificationType } from "../notifications/notification.entity";
import {
  createTestContext,
  decodeJwtPayload,
  TEST_AUTH_CONFIG,
  TestContext,
} from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import { RegisterOrganizationDto } from "./dto/auth.dto";

function isApiError(status: number) {
  return (error: unknown) => {
    assert.ok(error instanceof ApiException, String(error));
    assert.equal(error.getStatus(), status);
    return true;
  };
}

function organizationDto(
  overrides: Partial<RegisterOrganizationDto> = {},
): RegisterOrganizationDto {
  return {
    login: "Chess.Club",
    password: "s3cret-pass",
    name: "Пётр Иванов",
    organization: {
      name: "Шахматный клуб «Ладья»",
      description: "Клуб любителей шахмат для всех возрастов",
      sportIds: [2],
      newSportNames: ["Го"],
      city: "Казань",
      contactEmail: "club@example.com",
    },
    ...overrides,
  };
}

describe("AuthService", () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  describe("регистрация пользователя", () => {
    it("создаёт пользователя с ролью user, логином в нижнем регистре и выдаёт пару токенов", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "Ivan.Petrov",
        password: "s3cret-pass",
        name: "Иван",
      });
      const [user] = ctx.persistence.store.state.users;
      assert.equal(user.login, "ivan.petrov");
      assert.equal(user.role, UserRole.User);
      assert.notEqual(user.passwordHash, "s3cret-pass");

      const access = decodeJwtPayload(tokens.access_token);
      const refresh = decodeJwtPayload(tokens.refresh_token);
      assert.equal(access.sub, String(user.id));
      assert.equal(access.role, "user");
      assert.equal(access.typ, "access");
      assert.equal(refresh.typ, "refresh");
      assert.equal(access.sid, refresh.sid);
      assert.equal(
        (access.exp as number) - (access.iat as number),
        TEST_AUTH_CONFIG.accessTtlSeconds,
      );
      assert.equal(ctx.persistence.store.state.sessions.length, 1);
    });

    it("занятый логин без учёта регистра даёт 409", async () => {
      await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      await assert.rejects(
        ctx.auth.registerUser({
          login: "IVAN",
          password: "other-pass",
          name: "Иван 2",
        }),
        isApiError(409),
      );
      assert.equal(ctx.persistence.store.state.users.length, 1);
    });

    it("гонка регистраций (нарушение уникальности при вставке) тоже даёт 409", async () => {
      ctx.persistence.store.simulateLoginRaceOnce = true;
      await assert.rejects(
        ctx.auth.registerUser({
          login: "race",
          password: "s3cret-pass",
          name: "Гонка",
        }),
        (error) => {
          assert.ok(error instanceof ApiException);
          assert.equal(error.getStatus(), 409);
          assert.equal(error.message, "Логин уже занят");
          return true;
        },
      );
    });
  });

  describe("регистрация организации", () => {
    it("сохраняет заявку в уведомлениях всех администраторов, включая следующую страницу, без остальных ролей", async () => {
      const adminIds: number[] = [];
      for (let index = 0; index < 101; index += 1) {
        const admin = await ctx.persistence.users.create({
          login: `admin${index}`,
          name: "Администратор",
          passwordHash: "test-hash",
          role: UserRole.Admin,
        });
        adminIds.push(admin.id);
      }
      await ctx.persistence.users.create({
        login: "regular",
        name: "Участник",
        passwordHash: "test-hash",
        role: UserRole.User,
      });
      await ctx.auth.registerOrganization(organizationDto());
      const organization = ctx.persistence.store.state.organizations[0];
      const notifications = ctx.persistence.store.state.notifications;
      assert.deepEqual(
        notifications.map((item) => item.userId).sort((a, b) => a - b),
        adminIds,
      );
      for (const notification of notifications) {
        assert.equal(notification.type, NotificationType.ApplicationReceived);
        assert.equal(notification.title, "Заявка организации на модерацию");
        assert.match(notification.body, /Шахматный клуб «Ладья»/);
        assert.match(
          notification.body,
          /панели администратора, раздел „Организации“/,
        );
        assert.deepEqual(notification.payload, {
          organizationId: organization.id,
        });
        assert.equal(notification.link, null);
        assert.equal(notification.readAt, null);
        assert.deepEqual(notification.createdAt, ctx.clock.now());
      }
    });

    it("откатывает уведомления и организацию при ошибке открытия сессии", async () => {
      await ctx.persistence.users.create({
        login: "admin",
        name: "Администратор",
        passwordHash: "test-hash",
        role: UserRole.Admin,
      });
      const createNotifications = ctx.persistence.notifications.createMany.bind(
        ctx.persistence.notifications,
      );
      let savedCount = 0;
      ctx.persistence.notifications.createMany = async (items) => {
        await createNotifications(items);
        savedCount += items.length;
      };
      ctx.persistence.sessions.create = async () => {
        throw new Error("session failed");
      };
      await assert.rejects(
        ctx.auth.registerOrganization(organizationDto()),
        /session failed/,
      );
      assert.equal(savedCount, 1);
      assert.equal(ctx.persistence.store.state.notifications.length, 0);
      assert.equal(ctx.persistence.store.state.organizations.length, 0);
      assert.equal(ctx.persistence.store.state.users.length, 1);
    });
    it("создаёт аккаунт organization и профиль pending с видами спорта", async () => {
      const tokens = await ctx.auth.registerOrganization(organizationDto());
      assert.equal(decodeJwtPayload(tokens.access_token).role, "organization");
      const [account] = ctx.persistence.store.state.users;
      assert.equal(account.login, "chess.club");
      assert.equal(account.role, UserRole.Organization);
      const organization = await ctx.persistence.organizations.findByAccountId(
        account.id,
      );
      assert.ok(organization);
      assert.equal(organization.status, OrganizationStatus.Pending);
      assert.equal(organization.city, "Казань");
      assert.equal(organization.contactPhone, null);
      assert.deepEqual(organization.sports.map((sport) => sport.name).sort(), [
        "Го",
        "Шахматы",
      ]);
      const created = ctx.persistence.store.state.sports.find(
        (sport) => sport.name === "Го",
      );
      assert.equal(created?.createdByUserId, account.id);
    });

    it("неизвестный sportId даёт 400 и откатывает всю регистрацию", async () => {
      const dto = organizationDto();
      dto.organization.sportIds = [2, 404];
      await assert.rejects(ctx.auth.registerOrganization(dto), isApiError(400));
      assert.equal(ctx.persistence.store.state.users.length, 0);
      assert.equal(ctx.persistence.store.state.organizations.length, 0);
      assert.equal(ctx.persistence.store.state.sessions.length, 0);
      assert.equal(
        ctx.persistence.store.state.sports.some((sport) => sport.name === "Го"),
        false,
      );
    });

    it("без видов спорта даёт 400", async () => {
      const dto = organizationDto();
      dto.organization.sportIds = undefined;
      dto.organization.newSportNames = undefined;
      await assert.rejects(ctx.auth.registerOrganization(dto), isApiError(400));
    });

    it("занятый логин даёт 409", async () => {
      await ctx.auth.registerUser({
        login: "chess.club",
        password: "s3cret-pass",
        name: "Иван",
      });
      await assert.rejects(
        ctx.auth.registerOrganization(organizationDto()),
        isApiError(409),
      );
      assert.equal(ctx.persistence.store.state.organizations.length, 0);
    });
  });

  describe("вход", () => {
    beforeEach(async () => {
      await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
    });

    it("принимает логин в любом регистре и открывает новую сессию", async () => {
      const tokens = await ctx.auth.login({
        login: "IVAN",
        password: "s3cret-pass",
      });
      assert.equal(decodeJwtPayload(tokens.access_token).role, "user");
      assert.equal(ctx.persistence.store.state.sessions.length, 2);
    });

    it("неверный пароль и неизвестный логин дают одинаковый 401", async () => {
      for (const dto of [
        { login: "ivan", password: "wrong-pass" },
        { login: "nobody", password: "s3cret-pass" },
      ]) {
        await assert.rejects(ctx.auth.login(dto), (error: unknown) => {
          assert.ok(error instanceof ApiException);
          assert.equal(error.getStatus(), 401);
          assert.equal(error.message, "Неверный логин или пароль");
          return true;
        });
      }
    });

    it("находит аккаунт, созданный до нормализации логинов (смешанный регистр в БД)", async () => {
      const legacy = await ctx.persistence.users.create({
        login: "LegacyUser",
        name: "Старый",
        passwordHash: ctx.persistence.store.state.users[0].passwordHash,
        role: UserRole.User,
      });
      const tokens = await ctx.auth.login({
        login: "legacyuser",
        password: "s3cret-pass",
      });
      assert.equal(
        decodeJwtPayload(tokens.access_token).sub,
        String(legacy.id),
      );
    });
  });

  describe("сессии и обновление токенов", () => {
    it("refresh выдаёт новую пару в той же сессии и продлевает сессию", async () => {
      const first = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      ctx.clock.advanceSeconds(60);
      const second = await ctx.auth.refresh(first.refresh_token);
      assert.notEqual(second.refresh_token, first.refresh_token);
      assert.equal(
        decodeJwtPayload(second.access_token).sid,
        decodeJwtPayload(first.access_token).sid,
      );
      const [session] = ctx.persistence.store.state.sessions;
      assert.equal(session.lastUsedAt.getTime(), ctx.clock.now().getTime());
      assert.equal(
        session.expiresAt.getTime(),
        ctx.clock.now().getTime() + TEST_AUTH_CONFIG.refreshTtlSeconds * 1000,
      );
    });

    it("повторный и параллельный refresh одним токеном допустимы", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      await ctx.auth.refresh(tokens.refresh_token);
      const again = await ctx.auth.refresh(tokens.refresh_token);
      const parallel = await Promise.all([
        ctx.auth.refresh(tokens.refresh_token),
        ctx.auth.refresh(tokens.refresh_token),
      ]);
      for (const pair of [again, ...parallel]) {
        const user = await ctx.auth.authenticateAccess(pair.access_token);
        assert.equal(user.role, UserRole.User);
      }
    });

    it("access-токен не годится для refresh, refresh-токен — для доступа", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      await assert.rejects(
        ctx.auth.refresh(tokens.access_token),
        isApiError(401),
      );
      await assert.rejects(
        ctx.auth.authenticateAccess(tokens.refresh_token),
        isApiError(401),
      );
    });

    it("после logout сессия отозвана: и access, и refresh дают 401, другие сессии работают", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      const other = await ctx.auth.login({
        login: "ivan",
        password: "s3cret-pass",
      });
      const user = await ctx.auth.authenticateAccess(tokens.access_token);
      await ctx.auth.logout(user);
      await assert.rejects(
        ctx.auth.authenticateAccess(tokens.access_token),
        isApiError(401),
      );
      await assert.rejects(
        ctx.auth.refresh(tokens.refresh_token),
        isApiError(401),
      );
      assert.ok(await ctx.auth.authenticateAccess(other.access_token));
    });

    it("истёкший access-токен и истёкшая сессия дают 401", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      ctx.clock.advanceSeconds(TEST_AUTH_CONFIG.accessTtlSeconds);
      await assert.rejects(
        ctx.auth.authenticateAccess(tokens.access_token),
        isApiError(401),
      );
      const refreshed = await ctx.auth.refresh(tokens.refresh_token);
      assert.ok(await ctx.auth.authenticateAccess(refreshed.access_token));

      const [session] = ctx.persistence.store.state.sessions;
      session.expiresAt = new Date(ctx.clock.now().getTime() - 1);
      await assert.rejects(
        ctx.auth.refresh(refreshed.refresh_token),
        isApiError(401),
      );
      await assert.rejects(
        ctx.auth.authenticateAccess(refreshed.access_token),
        isApiError(401),
      );
    });

    it("refresh-токен после его exp даёт 401", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      ctx.clock.advanceSeconds(TEST_AUTH_CONFIG.refreshTtlSeconds);
      await assert.rejects(
        ctx.auth.refresh(tokens.refresh_token),
        isApiError(401),
      );
    });

    it("удалённый аккаунт даёт 401", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      ctx.persistence.store.state.users = [];
      await assert.rejects(
        ctx.auth.authenticateAccess(tokens.access_token),
        isApiError(401),
      );
      await assert.rejects(
        ctx.auth.refresh(tokens.refresh_token),
        isApiError(401),
      );
    });

    it("роль берётся из БД, а не из токена", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      ctx.persistence.store.state.users[0].role = UserRole.Admin;
      assert.equal(
        (await ctx.auth.authenticateAccess(tokens.access_token)).role,
        UserRole.Admin,
      );
    });
  });

  describe("текущий аккаунт", () => {
    it("для пользователя organization = null", async () => {
      const tokens = await ctx.auth.registerUser({
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
      });
      const me = await ctx.auth.me(
        await ctx.auth.authenticateAccess(tokens.access_token),
      );
      assert.equal(me.login, "ivan");
      assert.equal(me.role, UserRole.User);
      assert.equal(me.organization, null);
      assert.equal(me.createdAt, ctx.clock.now().toISOString());
    });

    it("для организации включает профиль со статусом", async () => {
      const tokens = await ctx.auth.registerOrganization(organizationDto());
      const me = await ctx.auth.me(
        await ctx.auth.authenticateAccess(tokens.access_token),
      );
      assert.equal(me.role, UserRole.Organization);
      assert.equal(me.organization?.status, OrganizationStatus.Pending);
      assert.equal(me.organization?.rejectionReason, null);
    });
  });
});
