import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ApiException } from "../common/api-exception";
import {
  FakeClock,
  InMemoryPersistence,
  createInMemoryPersistence,
} from "../testing/in-memory-persistence";
import { resolveSportSelection } from "./sport-selection";

describe("resolveSportSelection", () => {
  let persistence: InMemoryPersistence;

  beforeEach(() => {
    persistence = createInMemoryPersistence(new FakeClock());
    persistence.store.seedSports(["Футбол", "Шахматы", "Ёга-марафон"]);
  });

  it("возвращает существующие id без повторов", async () => {
    const ids = await resolveSportSelection(
      persistence.sports,
      { sportIds: [2, 1, 2], newSportNames: [] },
      1,
    );
    assert.deepEqual(ids, [2, 1]);
  });

  it("находит существующий вид по нормализованному названию вместо создания дубля", async () => {
    const ids = await resolveSportSelection(
      persistence.sports,
      { sportIds: [1], newSportNames: ["  шахматы ", "ЕГА-марафон", "футбол"] },
      1,
    );
    assert.deepEqual(ids, [1, 2, 3]);
    assert.equal(persistence.store.state.sports.length, 3);
  });

  it("создаёт новые виды с isSystem=false и автором", async () => {
    const ids = await resolveSportSelection(
      persistence.sports,
      { sportIds: [], newSportNames: ["Падел", " падел ", "Петанк"] },
      7,
    );
    assert.equal(ids.length, 2);
    const created = persistence.store.state.sports.filter((sport) =>
      ids.includes(sport.id),
    );
    assert.deepEqual(
      created.map(({ name, normalizedName, isSystem, createdByUserId }) => ({
        name,
        normalizedName,
        isSystem,
        createdByUserId,
      })),
      [
        {
          name: "Падел",
          normalizedName: "падел",
          isSystem: false,
          createdByUserId: 7,
        },
        {
          name: "Петанк",
          normalizedName: "петанк",
          isSystem: false,
          createdByUserId: 7,
        },
      ],
    );
  });

  it("неизвестный sportId даёт 400 с перечнем id", async () => {
    await assert.rejects(
      resolveSportSelection(
        persistence.sports,
        { sportIds: [1, 99, 100], newSportNames: [] },
        1,
      ),
      (error: unknown) => {
        assert.ok(error instanceof ApiException);
        assert.equal(error.getStatus(), 400);
        assert.deepEqual(error.details, [
          "sportIds: вид спорта с id 99 не найден",
          "sportIds: вид спорта с id 100 не найден",
        ]);
        return true;
      },
    );
  });

  it("требует от 1 до 20 видов спорта в итоге", async () => {
    await assert.rejects(
      resolveSportSelection(
        persistence.sports,
        { sportIds: [], newSportNames: [] },
        1,
      ),
      (error: unknown) =>
        error instanceof ApiException && error.getStatus() === 400,
    );
    const many = persistence.store.seedSports(
      Array.from({ length: 20 }, (_, index) => `Вид ${index}`),
    );
    const ids = many.map((sport) => sport.id);
    assert.equal(
      (
        await resolveSportSelection(
          persistence.sports,
          { sportIds: ids, newSportNames: [] },
          1,
        )
      ).length,
      20,
    );
    await assert.rejects(
      resolveSportSelection(
        persistence.sports,
        { sportIds: ids, newSportNames: ["Новый вид"] },
        1,
      ),
      (error: unknown) =>
        error instanceof ApiException &&
        error.getStatus() === 400 &&
        /от 1 до 20/.test(error.message),
    );
  });
});
