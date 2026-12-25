import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiException } from "../common/api-exception";
import { etag, parseResourceVersion } from "../common/resource-version";
import { ActivityFormat } from "../events/activity-format";
import { createTestContext } from "../testing/fixtures";
import { SportsService } from "./sports.service";

const status = (expected: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === expected;

describe("Sports CRUD: совместимость и версии", () => {
  it("сохраняет идемпотентность POST и не меняет подсказку существующего вида", async () => {
    const { persistence } = createTestContext();
    const service = new SportsService(persistence.sports);
    const created = await service.create("Падел", 1, ActivityFormat.HeadToHead);
    assert.equal(created.sport.defaultFormat, ActivityFormat.HeadToHead);
    assert.equal(created.sport.version, 1);
    const again = await service.create(" ПАДЕЛ ", 2, ActivityFormat.OpenGroup);
    assert.equal(again.created, false);
    assert.deepEqual(again.sport, created.sport);
    assert.ok(Array.isArray(await service.list()));
  });

  it("проверяет версии обновлений, уникальность и удаление неиспользуемого вида", async () => {
    const { persistence } = createTestContext();
    const service = new SportsService(persistence.sports);
    const created = await service.create("Падел", 1);
    const updated = await service.update(created.sport.id, 1, {
      defaultFormat: ActivityFormat.HeadToHead,
    });
    assert.equal(updated.version, 2);
    assert.equal(updated.defaultFormat, ActivityFormat.HeadToHead);
    await assert.rejects(
      service.update(updated.id, 1, { name: "Петанк" }),
      status(412),
    );
    await assert.rejects(
      service.update(updated.id, 2, { name: "Футбол" }),
      status(409),
    );
    await assert.rejects(service.delete(updated.id, 1), status(412));
    await service.delete(updated.id, 2);
    await assert.rejects(service.findById(updated.id), status(404));
    await assert.rejects(service.delete(updated.id, 2), status(404));
  });

  it("не удаляет спортивные интересы существующей организации", async () => {
    const { auth, persistence } = createTestContext();
    await auth.registerOrganization({
      login: "sport.club",
      password: "password-123",
      name: "Представитель",
      organization: {
        name: "Клуб",
        description: "Клуб совместного спорта",
        sportIds: [1],
      },
    });
    await assert.rejects(
      new SportsService(persistence.sports).delete(1, 1),
      status(409),
    );
    assert.equal(Number(Boolean(await persistence.sports.findById(1))), 1);
  });

  it("сильный ETag обязателен; wildcard и несколько версий не разрешены", () => {
    assert.equal(parseResourceVersion(etag(12)), 12);
    assert.throws(() => parseResourceVersion(undefined), status(428));
    for (const invalid of [
      "*",
      'W/"1"',
      '"0"',
      "1",
      '"1", "2"',
      '"2147483648"',
    ])
      assert.throws(() => parseResourceVersion(invalid), status(400));
  });
});
