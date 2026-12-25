import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertRanked,
  event,
  FRI_19,
  interest,
  L,
  msk,
  NOW,
  POINT,
  refusal,
  SPORTS,
  user,
  WEEKDAY_EVENING,
  WEEKEND_MORNING,
} from "../../testing/recommendation-fixtures";
import { FeedbackReason } from "../feedback.enums";
import { feedbackMultipliers } from "./feedback";
import { rankEvents } from "./rank";

const FOOTBALL = "Вы занимаетесь: Футбол";
const INTERMEDIATE = "Ваш уровень: Любитель";
const SAT_MORNING = "Суббота утром — вам удобно";
const KM_3 = "3 км от вас";

describe("04 · отказы", () => {
  const runner = (...ages: number[]) =>
    user({
      interests: [interest(SPORTS.running, L.Intermediate)],
      preferredTimeRanges: WEEKEND_MORNING,
      feedback: ages.map((age) =>
        refusal(FeedbackReason.NotMySport, age, { sportId: SPORTS.running.id }),
      ),
    });
  const run = event({ sport: SPORTS.running, km: 3 });
  const RUN_REASONS = ["Вы занимаетесь: Бег", INTERMEDIATE, SAT_MORNING];

  it("#6 «не мой спорт» 3 и 10 дней назад — m = 0,086, 25 без причин про спорт", () => {
    const viewer = runner(3, 10);
    const m = feedbackMultipliers(viewer, NOW).sport(SPORTS.running.id);
    assert.ok(Math.abs(m - 0.086) < 0.001, `m_вид = ${m}`);
    const [result] = rankEvents(viewer, [run], POINT, NOW);
    assertRanked(result, 24.67, 25, [SAT_MORNING, KM_3]);
  });

  it("#6.1 3 и 40 дней назад — m = 0,524, 49", () => {
    const viewer = runner(3, 40);
    const m = feedbackMultipliers(viewer, NOW).sport(SPORTS.running.id);
    assert.ok(Math.abs(m - 0.524) < 0.001, `m_вид = ${m}`);
    const [result] = rankEvents(viewer, [run], POINT, NOW);
    assertRanked(result, 48.72, 49, RUN_REASONS);
  });

  it("#6.2 один отказ вчера — m = 0,676, 57: случайный клик почти прощается", () => {
    const [result] = rankEvents(runner(1), [run], POINT, NOW);
    assertRanked(result, 57.08, 57, RUN_REASONS);
  });

  describe("#18 «Далеко» 1 и 2 дня назад — R_эфф = 7,34, фильтр 14,68 км", () => {
    const viewer = user({
      interests: [interest(SPORTS.football, L.Intermediate)],
      preferredTimeRanges: WEEKEND_MORNING,
      feedback: [
        refusal(FeedbackReason.TooFar, 1),
        refusal(FeedbackReason.TooFar, 2),
      ],
    });
    const reasons = [FOOTBALL, INTERMEDIATE, SAT_MORNING];

    it("R_эфф", () => {
      const share = feedbackMultipliers(viewer, NOW).radiusShare;
      assert.ok(Math.abs(10 * share - 7.34) < 0.005, `R_эфф = ${10 * share}`);
    });

    it("а) 6 км — 70", () => {
      const [result] = rankEvents(viewer, [event({ km: 6 })], POINT, NOW);
      assertRanked(result, 69.83, 70, reasons);
    });

    it("б) 12 км — 67", () => {
      const [result] = rankEvents(viewer, [event({ km: 12 })], POINT, NOW);
      assertRanked(result, 66.55, 67, reasons);
    });

    it("в) 15 км — не показывается (без отказов было бы 67)", () => {
      assert.deepEqual(rankEvents(viewer, [event({ km: 15 })], POINT, NOW), []);
      const fresh = { ...viewer, feedback: [] };
      assert.equal(
        rankEvents(fresh, [event({ km: 15 })], POINT, NOW)[0]?.score,
        67,
      );
    });
  });

  const twoSlots = (feedback: ReturnType<typeof refusal>[]) =>
    user({
      interests: [interest(SPORTS.football, L.Intermediate)],
      preferredTimeRanges: [...WEEKEND_MORNING, ...WEEKDAY_EVENING],
      feedback,
    });
  const saturday = event({ id: 1, km: 3 });
  const friday = event({ id: 2, km: 3, startsAt: FRI_19 });

  it("#19 «Не то время» по выходным утрам — пятница вечером 75 выше субботы 65", () => {
    const viewer = twoSlots([
      refusal(FeedbackReason.BadTime, 1, { startsAt: msk("2026-10-17T10:00") }),
      refusal(FeedbackReason.BadTime, 2, { startsAt: msk("2026-10-18T09:00") }),
    ]);
    assert.equal(feedbackMultipliers(viewer, NOW).time(saturday.startsAt), 0);
    const [first, second] = rankEvents(viewer, [saturday, friday], POINT, NOW);
    assert.equal(first.event.id, 2);
    assertRanked(first, 74.9, 75, [
      FOOTBALL,
      INTERMEDIATE,
      "Пятница вечером — вам удобно",
    ]);
    assertRanked(second, 64.9, 65, [FOOTBALL, INTERMEDIATE, KM_3]);
  });

  it("#19.1 один «Не то время» вчера — суббота 72, слот ещё почти удобный", () => {
    const viewer = twoSlots([
      refusal(FeedbackReason.BadTime, 1, { startsAt: msk("2026-10-17T10:00") }),
    ]);
    const [result] = rankEvents(viewer, [saturday], POINT, NOW);
    assertRanked(result, 71.66, 72, [FOOTBALL, INTERMEDIATE, KM_3]);
  });

  describe("#20 «Не мой уровень» — только вне диапазона", () => {
    const advancedOnly = event({
      km: 3,
      levelMin: L.Advanced,
      levelMax: L.Advanced,
    });
    const reasons = [FOOTBALL, SAT_MORNING, KM_3];
    const viewer = (feedback: ReturnType<typeof refusal>[]) =>
      user({
        interests: [interest(SPORTS.football, L.Intermediate)],
        preferredTimeRanges: WEEKEND_MORNING,
        feedback,
      });

    it("а) без отказов — 63", () => {
      const [result] = rankEvents(viewer([]), [advancedOnly], POINT, NOW);
      assertRanked(result, 62.9, 63, reasons);
    });

    it("б) один отказ вчера (по Бегу) — 60", () => {
      const feedback = [
        refusal(FeedbackReason.WrongLevel, 1, { sportId: SPORTS.running.id }),
      ];
      const [result] = rankEvents(viewer(feedback), [advancedOnly], POINT, NOW);
      assertRanked(result, 60.3, 60, reasons);
    });

    it("в диапазоне уровня отказ не влияет", () => {
      const feedback = [refusal(FeedbackReason.WrongLevel, 1)];
      const [result] = rankEvents(
        viewer(feedback),
        [event({ km: 3 })],
        POINT,
        NOW,
      );
      assertRanked(result, 74.9, 75, [FOOTBALL, INTERMEDIATE, SAT_MORNING]);
    });
  });
});
