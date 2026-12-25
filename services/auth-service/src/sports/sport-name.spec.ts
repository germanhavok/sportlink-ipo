import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SYSTEM_SPORTS } from "../migrations/1760860800000-AuthRegistration";
import { cleanSportName, normalizeSportName } from "./sport-name";

describe("нормализация названий видов спорта", () => {
  it("обрезает края, схлопывает пробелы, приводит к нижнему регистру и заменяет ё на е", () => {
    assert.equal(
      normalizeSportName("  Настольный \t  ТЕННИС "),
      "настольный теннис",
    );
    assert.equal(
      normalizeSportName("Скандинавская ходьба"),
      "скандинавская ходьба",
    );
    assert.equal(normalizeSportName("Пёстрый Ёрш"), "пестрый ерш");
  });

  it("приводит Unicode к NFC, чтобы составные символы совпадали с готовыми", () => {
    const decomposed = "Йога";
    assert.equal(normalizeSportName(decomposed), normalizeSportName("Йога"));
  });

  it("очищенное название сохраняет регистр", () => {
    assert.equal(cleanSportName("  Падел   Теннис "), "Падел Теннис");
  });

  it("ключи системных видов из миграции совпадают с normalizeSportName и уникальны", () => {
    const keys = SYSTEM_SPORTS.map((name) => normalizeSportName(name));
    assert.deepEqual(
      keys,
      SYSTEM_SPORTS.map((name) => name.toLowerCase().replace(/ё/g, "е")),
    );
    assert.equal(new Set(keys).size, SYSTEM_SPORTS.length);
    assert.equal(SYSTEM_SPORTS.length, 20);
  });
});
