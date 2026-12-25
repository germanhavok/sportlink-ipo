import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatMultirange,
  MINUTES_IN_WEEK,
  normalizeRanges,
  parseMultirange,
  validateRanges,
  weeklyTimeRangesTransformer,
} from "./weekly-time-ranges";

describe("weekly-time-ranges", () => {
  it("неделя — 10080 минут", () => {
    assert.equal(MINUTES_IN_WEEK, 10080);
  });

  it("validateRanges: границы недели, from < to, не больше 30", () => {
    assert.deepEqual(
      validateRanges([
        { from: 0, to: 10080 },
        { from: 7560, to: 7920 },
      ]),
      [],
    );
    assert.deepEqual(validateRanges([{ from: 720, to: 720 }]), [
      "preferredTimeRanges.0: начало должно быть раньше конца",
    ]);
    assert.deepEqual(validateRanges([{ from: 10, to: 5 }]).length, 1);
    assert.deepEqual(validateRanges([{ from: -1, to: 5 }]).length, 1);
    assert.deepEqual(validateRanges([{ from: 10000, to: 10081 }]).length, 1);
    assert.deepEqual(validateRanges([{ from: 1.5, to: 5 }]).length, 1);
    const tooMany = Array.from({ length: 31 }, (_, index) => ({
      from: index * 100,
      to: index * 100 + 50,
    }));
    assert.deepEqual(validateRanges(tooMany), [
      "preferredTimeRanges: должно быть не больше 30 диапазонов",
    ]);
  });

  it("normalizeRanges сортирует и склеивает пересекающиеся и соседние", () => {
    assert.deepEqual(normalizeRanges([]), []);
    assert.deepEqual(
      normalizeRanges([
        { from: 9000, to: 9360 },
        { from: 360, to: 720 },
        { from: 600, to: 900 },
        { from: 900, to: 1000 },
        { from: 7560, to: 7920 },
        { from: 7600, to: 7700 },
      ]),
      [
        { from: 360, to: 1000 },
        { from: 7560, to: 7920 },
        { from: 9000, to: 9360 },
      ],
    );
  });

  it("normalizeRanges не меняет вход", () => {
    const input = [
      { from: 20, to: 30 },
      { from: 0, to: 25 },
    ];
    normalizeRanges(input);
    assert.deepEqual(input, [
      { from: 20, to: 30 },
      { from: 0, to: 25 },
    ]);
  });

  it("литерал int4multirange туда и обратно", () => {
    const ranges = [
      { from: 360, to: 720 },
      { from: 7560, to: 7920 },
    ];
    assert.equal(formatMultirange(ranges), "{[360,720),[7560,7920)}");
    assert.equal(formatMultirange([]), "{}");
    assert.deepEqual(parseMultirange("{[360,720),[7560,7920)}"), ranges);
    assert.deepEqual(parseMultirange("{}"), []);
    assert.deepEqual(parseMultirange("{(359,719], [7560,7919]}"), ranges);
    assert.throws(() => parseMultirange("{[360,)}"));
  });

  it("transformer: массив ↔ строка, null из БД — пустой массив", () => {
    const ranges = [{ from: 1020, to: 1380 }];
    assert.equal(weeklyTimeRangesTransformer.to(ranges), "{[1020,1380)}");
    assert.equal(weeklyTimeRangesTransformer.to(undefined), undefined);
    assert.deepEqual(weeklyTimeRangesTransformer.from("{[1020,1380)}"), ranges);
    assert.deepEqual(weeklyTimeRangesTransformer.from(null), []);
  });
});
