import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistence,
} from "../testing/in-memory-persistence";
import { SportTermsService } from "./sport-terms.service";

describe("SportTermsService", () => {
  let persistence: InMemoryPersistence;
  let service: SportTermsService;

  beforeEach(() => {
    persistence = createInMemoryPersistence(new FakeClock());
    persistence.store.seedSports(["Шахматы"]);
    persistence.store.seedSports(["Мой вид"], false);
    service = new SportTermsService(persistence.sportTerms);
  });

  it("создаёт, редактирует и сортирует термины официального вида", async () => {
    const first = await service.create(1, {
      name: "Дебют",
      text: "Начало партии",
    });
    const second = await service.create(1, {
      name: "Эндшпиль",
      text: "Конец партии",
    });
    assert.deepEqual(
      (await service.list(1)).map((term) => term.name),
      ["Дебют", "Эндшпиль"],
    );
    await service.update(1, first.id, { text: "Начальная стадия партии" });
    assert.equal((await service.list(1))[0].text, "Начальная стадия партии");
    assert.deepEqual(
      (await service.order(1, [second.id, first.id])).map((term) => term.id),
      [second.id, first.id],
    );
    await service.delete(1, first.id);
    assert.equal((await service.list(1)).length, 1);
  });

  it("не меняет пользовательские виды и отклоняет неполный порядок", async () => {
    await assert.rejects(service.list(2), { status: 404 });
    const term = await service.create(1, {
      name: "Дебют",
      text: "Начало партии",
    });
    await assert.rejects(service.create(1, { name: "дебют", text: "Иное" }), {
      status: 409,
    });
    await assert.rejects(service.order(1, []), { status: 400 });
    await assert.rejects(service.update(1, term.id, {}), { status: 400 });
  });
});
