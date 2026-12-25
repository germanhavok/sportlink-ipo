import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
  FakeClock,
  InMemoryPersistence,
  createInMemoryPersistence,
} from "../testing/in-memory-persistence";
import { SportsService } from "./sports.service";
import { SportTemplate } from "./sport-template";

describe("SportsService", () => {
  let persistence: InMemoryPersistence;
  let service: SportsService;

  beforeEach(() => {
    persistence = createInMemoryPersistence(new FakeClock());
    persistence.store.seedSports(["Шахматы", "Футбол", "Ёга"]);
    persistence.store.seedSports(["Аэрохоккей"], false);
    service = new SportsService(persistence.sports);
  });

  it("сортирует: сначала системные, затем по названию", async () => {
    const names = (await service.list()).map((sport) => sport.name);
    assert.deepEqual(names, ["Ёга", "Футбол", "Шахматы"]);
  });

  it("ищет по подстроке без учёта регистра и различия ё/е, пустой поиск игнорирует", async () => {
    assert.deepEqual(
      (await service.list("  ЕГА ")).map((sport) => sport.name),
      ["Ёга"],
    );
    assert.equal((await service.list("   ")).length, 3);
  });

  it("создание идемпотентно по нормализованному названию", async () => {
    const created = await service.create("  Падел ", 5);
    assert.equal(created.created, true);
    assert.deepEqual(created.sport, {
      id: 5,
      name: "Падел",
      isSystem: false,
      isAdminDefined: true,
      isPopular: false,
      defaultFormat: "open_group",
      version: 1,
      template: { ...new SportTemplate() },
    });
    const again = await service.create("ПАДЕЛ", 6);
    assert.equal(again.created, false);
    assert.deepEqual(again.sport, created.sport);
    const existing = await service.create("шахматы", 6);
    assert.deepEqual(existing, {
      sport: {
        id: 1,
        name: "Шахматы",
        isSystem: true,
        isAdminDefined: true,
        isPopular: false,
        defaultFormat: "open_group",
        version: 1,
        template: { ...new SportTemplate() },
      },
      created: false,
    });
  });
});
