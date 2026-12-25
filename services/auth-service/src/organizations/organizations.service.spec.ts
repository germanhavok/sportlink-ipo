import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ApiException } from "../common/api-exception";
import { createTestContext, TestContext } from "../testing/fixtures";
import { UserRole } from "../users/user-role.enum";
import { OrganizationStatus } from "./organization-status.enum";

function isApiError(status: number, message?: RegExp) {
  return (error: unknown) => {
    assert.ok(error instanceof ApiException, String(error));
    assert.equal(error.getStatus(), status);
    if (message) {
      assert.match(error.message, message);
    }
    return true;
  };
}

describe("OrganizationsService", () => {
  let ctx: TestContext;
  let adminId: number;

  async function registerOrganization(
    login: string,
    name: string,
    sportIds = [1],
  ): Promise<{ accountId: number; id: number }> {
    await ctx.auth.registerOrganization({
      login,
      password: "s3cret-pass",
      name: "Представитель",
      organization: {
        name,
        description: "Описание организации для теста",
        sportIds,
      },
    });
    const account = await ctx.persistence.users.findByLogin(login);
    assert.ok(account);
    const organization = await ctx.persistence.organizations.findByAccountId(
      account.id,
    );
    assert.ok(organization);
    return { accountId: account.id, id: organization.id };
  }

  beforeEach(async () => {
    ctx = createTestContext();
    const admin = await ctx.persistence.users.create({
      login: "admin",
      name: "Админ",
      passwordHash: "x",
      role: UserRole.Admin,
    });
    adminId = admin.id;
  });

  describe("модерация", () => {
    it("approve из pending: статус approved, фиксируются администратор и время", async () => {
      const { id } = await registerOrganization("club", "Клуб");
      ctx.clock.advanceSeconds(10);
      const approved = await ctx.organizations.approve(adminId, id);
      assert.equal(approved.status, OrganizationStatus.Approved);
      assert.equal(approved.reviewedBy?.id, adminId);
      assert.equal(approved.reviewedBy?.role, UserRole.Admin);
      assert.equal(approved.reviewedAt, ctx.clock.now().toISOString());
      assert.equal(approved.account.login, "club");
    });

    it("повторный approve даёт 409", async () => {
      const { id } = await registerOrganization("club", "Клуб");
      await ctx.organizations.approve(adminId, id);
      await assert.rejects(
        ctx.organizations.approve(adminId, id),
        isApiError(409, /уже одобрена/),
      );
    });

    it("reject из pending и approved сохраняет причину; повторный reject даёт 409", async () => {
      const { id } = await registerOrganization("club", "Клуб");
      const rejected = await ctx.organizations.reject(
        adminId,
        id,
        "Нет контактов",
      );
      assert.equal(rejected.status, OrganizationStatus.Rejected);
      assert.equal(rejected.rejectionReason, "Нет контактов");
      await assert.rejects(
        ctx.organizations.reject(adminId, id, "Ещё раз"),
        isApiError(409, /уже отклонена/),
      );

      const approved = await ctx.organizations.approve(adminId, id);
      assert.equal(approved.status, OrganizationStatus.Approved);
      assert.equal(approved.rejectionReason, null);
      const rejectedAgain = await ctx.organizations.reject(
        adminId,
        id,
        "Нарушение правил",
      );
      assert.equal(rejectedAgain.status, OrganizationStatus.Rejected);
    });

    it("несуществующая организация даёт 404", async () => {
      await assert.rejects(
        ctx.organizations.approve(adminId, 999),
        isApiError(404),
      );
      await assert.rejects(
        ctx.organizations.reject(adminId, 999, "Причина"),
        isApiError(404),
      );
      await assert.rejects(ctx.organizations.getForAdmin(999), isApiError(404));
    });

    it("админский список: сначала pending, затем новые; фильтр по статусу и поиск", async () => {
      const first = await registerOrganization("first", "Первый клуб");
      ctx.clock.advanceSeconds(1);
      const second = await registerOrganization("second", "Второй клуб");
      ctx.clock.advanceSeconds(1);
      const third = await registerOrganization("third", "Третья секция");
      await ctx.organizations.approve(adminId, third.id);

      const all = await ctx.organizations.listForAdmin({});
      assert.deepEqual(
        all.items.map((item) => item.id),
        [second.id, first.id, third.id],
      );
      assert.deepEqual(
        { total: all.total, page: all.page, limit: all.limit },
        { total: 3, page: 1, limit: 20 },
      );

      const approved = await ctx.organizations.listForAdmin({
        status: OrganizationStatus.Approved,
      });
      assert.deepEqual(
        approved.items.map((item) => item.id),
        [third.id],
      );
      const found = await ctx.organizations.listForAdmin({
        search: " КЛУБ ",
        page: 2,
        limit: 1,
      });
      assert.deepEqual(
        found.items.map((item) => item.id),
        [first.id],
      );
      assert.equal(found.total, 2);
    });
  });

  describe("публичный каталог", () => {
    it("показывает только одобренные; неодобренные и несуществующие — 404", async () => {
      const pending = await registerOrganization("pending", "Ждущий клуб");
      const approved = await registerOrganization(
        "approved",
        "Одобренный клуб",
        [1, 2],
      );
      const rejected = await registerOrganization(
        "rejected",
        "Отклонённый клуб",
      );
      await ctx.organizations.approve(adminId, approved.id);
      await ctx.organizations.reject(adminId, rejected.id, "Причина отказа");

      const card = await ctx.organizations.getPublic(approved.id);
      assert.equal(card.name, "Одобренный клуб");
      assert.equal("status" in card, false);
      await assert.rejects(
        ctx.organizations.getPublic(pending.id),
        isApiError(404),
      );
      await assert.rejects(
        ctx.organizations.getPublic(rejected.id),
        isApiError(404),
      );
      await assert.rejects(ctx.organizations.getPublic(12345), isApiError(404));

      const list = await ctx.organizations.listPublic({});
      assert.deepEqual(
        list.items.map((item) => item.id),
        [approved.id],
      );
      assert.equal(
        (await ctx.organizations.listPublic({ sportId: 2 })).total,
        1,
      );
      assert.equal(
        (await ctx.organizations.listPublic({ sportId: 3 })).total,
        0,
      );
      assert.equal(
        (await ctx.organizations.listPublic({ search: "одобрен" })).total,
        1,
      );
    });
  });

  describe("профиль своей организации", () => {
    it("откатывает повторную подачу и изменения профиля при ошибке сохранения уведомлений", async () => {
      const { id, accountId } = await registerOrganization("club", "Клуб");
      await ctx.organizations.reject(adminId, id, "Уточните описание");
      const before = structuredClone(ctx.persistence.store.state);
      const createNotifications = ctx.persistence.notifications.createMany.bind(
        ctx.persistence.notifications,
      );
      ctx.persistence.notifications.createMany = async (items) => {
        await createNotifications(items);
        throw new Error("notifications failed");
      };
      await assert.rejects(
        ctx.organizations.updateMine(accountId, { name: "Новый клуб" }),
        /notifications failed/,
      );
      assert.deepEqual(ctx.persistence.store.state, before);
    });

    it("отправляет повторную заявку администраторам один раз и не дублирует уведомления при обычных правках", async () => {
      const { id, accountId } = await registerOrganization("club", "Клуб");
      assert.equal(ctx.persistence.store.state.notifications.length, 1);
      await ctx.organizations.updateMine(accountId, { city: "Москва" });
      assert.equal(ctx.persistence.store.state.notifications.length, 1);
      await ctx.organizations.reject(adminId, id, "Уточните описание");
      await ctx.organizations.updateMine(accountId, {
        name: "Обновлённый клуб",
      });
      assert.equal(ctx.persistence.store.state.notifications.length, 2);
      const notification = ctx.persistence.store.state.notifications[1];
      assert.equal(notification.userId, adminId);
      assert.deepEqual(notification.payload, { organizationId: id });
      assert.match(notification.body, /Обновлённый клуб/);
      await ctx.organizations.updateMine(accountId, { city: "Казань" });
      assert.equal(ctx.persistence.store.state.notifications.length, 2);
      await ctx.organizations.approve(adminId, id);
      await ctx.organizations.updateMine(accountId, { city: "Омск" });
      assert.equal(ctx.persistence.store.state.notifications.length, 2);
    });
    it("правка отклонённого профиля возвращает его в pending и очищает решение", async () => {
      const { id, accountId } = await registerOrganization("club", "Клуб");
      await ctx.organizations.reject(adminId, id, "Нет описания");
      const updated = await ctx.organizations.updateMine(accountId, {
        description: "Подробное новое описание клуба",
      });
      assert.equal(updated.status, OrganizationStatus.Pending);
      assert.equal(updated.rejectionReason, null);
      assert.equal(updated.reviewedAt, null);
      assert.equal(updated.description, "Подробное новое описание клуба");
      const forAdmin = await ctx.organizations.getForAdmin(id);
      assert.equal(forAdmin.reviewedBy, null);
    });

    it("в approved и pending статус не меняется", async () => {
      const { id, accountId } = await registerOrganization("club", "Клуб");
      assert.equal(
        (await ctx.organizations.updateMine(accountId, { name: "Клуб 2" }))
          .status,
        OrganizationStatus.Pending,
      );
      await ctx.organizations.approve(adminId, id);
      const updated = await ctx.organizations.updateMine(accountId, {
        city: "Москва",
      });
      assert.equal(updated.status, OrganizationStatus.Approved);
      assert.equal(updated.city, "Москва");
      assert.equal(updated.name, "Клуб 2");
    });

    it("null очищает контакты, отсутствующие поля не меняются", async () => {
      const { accountId } = await registerOrganization("club", "Клуб");
      await ctx.organizations.updateMine(accountId, {
        city: "Москва",
        website: "https://club.example",
      });
      const cleared = await ctx.organizations.updateMine(accountId, {
        city: null,
        contactPhone: "",
      });
      assert.equal(cleared.city, null);
      assert.equal(cleared.contactPhone, null);
      assert.equal(cleared.website, "https://club.example");
    });

    it("sportIds заменяет набор, newSportNames добавляет к текущему", async () => {
      const { accountId } = await registerOrganization("club", "Клуб", [1, 2]);
      const replaced = await ctx.organizations.updateMine(accountId, {
        sportIds: [3],
      });
      assert.deepEqual(
        replaced.sports.map((sport) => sport.id),
        [3],
      );
      const appended = await ctx.organizations.updateMine(accountId, {
        newSportNames: ["Футбол", "Падел"],
      });
      assert.deepEqual(appended.sports.map((sport) => sport.name).sort(), [
        "Настольный теннис",
        "Падел",
        "Футбол",
      ]);
      await assert.rejects(
        ctx.organizations.updateMine(accountId, { sportIds: [] }),
        isApiError(400),
      );
      await assert.rejects(
        ctx.organizations.updateMine(accountId, { sportIds: [404] }),
        isApiError(400),
      );
    });

    it("неудачная правка не меняет профиль", async () => {
      const { accountId } = await registerOrganization("club", "Клуб");
      await assert.rejects(
        ctx.organizations.updateMine(accountId, {
          name: "Новое имя",
          sportIds: [404],
        }),
        isApiError(400),
      );
      assert.equal((await ctx.organizations.getMine(accountId)).name, "Клуб");
    });

    it("аккаунт без профиля получает 404", async () => {
      await assert.rejects(ctx.organizations.getMine(adminId), isApiError(404));
      await assert.rejects(
        ctx.organizations.updateMine(adminId, { name: "Клуб" }),
        isApiError(404),
      );
    });
  });
});
