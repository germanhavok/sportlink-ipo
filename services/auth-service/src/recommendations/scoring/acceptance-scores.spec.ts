import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertRanked,
  event,
  FRI_19,
  interest,
  L,
  msk,
  northOf,
  NOW,
  POINT,
  SAT_10,
  SPORTS,
  TUE_14,
  user,
  WEEKDAY_EVENING,
  WEEKDAY_MORNING,
  WEEKEND_MORNING,
} from "../../testing/recommendation-fixtures";
import { rankEvents } from "./rank";
import { timeShare } from "./weekly-time";

const FOOTBALL = "Вы занимаетесь: Футбол";
const INTERMEDIATE = "Ваш уровень: Любитель";
const BEGINNER_LEVEL = "Ваш уровень: Новичок";
const FOR_BEGINNERS = "Подходит новичкам";
const SAT_MORNING = "Суббота утром — вам удобно";
const GOALKEEPER = "Нужен вратарь — вы вратарь";

const goalkeeperSlot = (taken: number) => ({
  code: "goalkeeper",
  name: "Вратарь",
  capacity: 2,
  taken,
});

describe("04 · оценка одного мероприятия", () => {
  const goalkeeper = user({
    interests: [interest(SPORTS.football, L.Intermediate, ["goalkeeper"])],
    preferredTimeRanges: WEEKEND_MORNING,
  });
  const game = (overrides = {}) =>
    event({
      levelMin: L.Intermediate,
      levelMax: L.Advanced,
      roleSlots: [goalkeeperSlot(1)],
      ...overrides,
    });

  it("#1 свободен слот «Вратарь» — 93", () => {
    const [result] = rankEvents(goalkeeper, [game()], POINT, NOW);
    assertRanked(result, 93.06, 93, [FOOTBALL, INTERMEDIATE, GOALKEEPER]);
  });

  it("#10 оба слота «Вратарь» заняты — 78", () => {
    const [result] = rankEvents(
      goalkeeper,
      [game({ roleSlots: [goalkeeperSlot(2)] })],
      POINT,
      NOW,
    );
    assertRanked(result, 78.06, 78, [FOOTBALL, INTERMEDIATE, "1 км от вас"]);
  });

  const teamEvent = (membersCount: number) =>
    event({
      km: 1.5,
      levelMin: L.Intermediate,
      levelMax: L.Advanced,
      teams: [{ capacity: 7, membersCount, lookingFor: ["goalkeeper"] }],
      roleNames: { goalkeeper: "Вратарь", defender: "Защитник" },
    });

  it("#9 команда «Северные» ищет вратаря — 92", () => {
    const [result] = rankEvents(goalkeeper, [teamEvent(4)], POINT, NOW);
    assertRanked(result, 92.18, 92, [FOOTBALL, INTERMEDIATE, GOALKEEPER]);
  });

  it("#9.1 команда заполнена — 77", () => {
    const [result] = rankEvents(goalkeeper, [teamEvent(7)], POINT, NOW);
    assertRanked(result, 77.18, 77, [FOOTBALL, INTERMEDIATE, "1,5 км от вас"]);
  });

  it("#9.2 защитник — роль не совпала, 77", () => {
    const defender = user({
      interests: [interest(SPORTS.football, L.Intermediate, ["defender"])],
      preferredTimeRanges: WEEKEND_MORNING,
    });
    const [result] = rankEvents(defender, [teamEvent(4)], POINT, NOW);
    assertRanked(result, 77.18, 77, [FOOTBALL, INTERMEDIATE, "1,5 км от вас"]);
  });

  it("#2 новичок: «только Опытный» 55 ниже «для новичков» 75", () => {
    const novice = user({
      interests: [interest(SPORTS.football, L.Beginner)],
      preferredTimeRanges: WEEKEND_MORNING,
    });
    const advancedOnly = event({
      id: 1,
      km: 3,
      levelMin: L.Advanced,
      levelMax: L.Advanced,
    });
    const forBeginners = event({
      id: 2,
      km: 3,
      levelMin: L.Beginner,
      levelMax: L.Intermediate,
      beginnerFriendly: true,
    });
    const [first, second] = rankEvents(
      novice,
      [advancedOnly, forBeginners],
      POINT,
      NOW,
    );
    assertRanked(first, 74.9, 75, [FOOTBALL, BEGINNER_LEVEL, SAT_MORNING]);
    assert.equal(first.event.id, 2);
    assertRanked(second, 54.9, 55, [FOOTBALL, SAT_MORNING, "3 км от вас"]);
  });

  const chessFan = user({
    interests: [interest(SPORTS.chess, L.Intermediate)],
    preferredTimeRanges: WEEKDAY_EVENING,
  });
  const chess = (overrides = {}) =>
    event({
      sport: SPORTS.chess,
      startsAt: FRI_19,
      levelMin: L.Intermediate,
      levelMax: L.Advanced,
      ...overrides,
    });
  const chessReasons = (third: string) => [
    "Вы занимаетесь: Шахматы",
    INTERMEDIATE,
    third,
  ];

  it("#13 близкий офлайн 78 выше онлайна 75", () => {
    const offline = chess({ id: 1, km: 1 });
    const online = chess({ id: 2, locationType: "online" });
    const [first, second] = rankEvents(chessFan, [online, offline], POINT, NOW);
    assert.equal(first.event.id, 1);
    assertRanked(first, 78.06, 78, chessReasons("1 км от вас"));
    assertRanked(second, 75.05, 75, chessReasons("Онлайн — можно из дома"));
  });

  it("#13.1 онлайн не отсекается расстоянием — точка в 300 км, 75", () => {
    const online = chess({ locationType: "online" });
    const [result] = rankEvents(chessFan, [online], northOf(300), NOW);
    assertRanked(result, 75.05, 75, chessReasons("Онлайн — можно из дома"));
  });

  describe("#13.2 радиус 3 км (h = 2)", () => {
    const nearby = user({
      interests: [interest(SPORTS.football, L.Intermediate)],
      radiusKm: 3,
    });

    it("а) 1,5 км — 64", () => {
      const [result] = rankEvents(nearby, [event({ km: 1.5 })], POINT, NOW);
      assertRanked(result, 63.92, 64, [
        FOOTBALL,
        INTERMEDIATE,
        "1,5 км от вас",
      ]);
    });

    it("б) 4 км — 59, без причины расстояния", () => {
      const [result] = rankEvents(nearby, [event({ km: 4 })], POINT, NOW);
      assertRanked(result, 58.75, 59, [FOOTBALL, INTERMEDIATE]);
    });

    it("в) 7 км — не показывается (> 2·3)", () => {
      assert.deepEqual(rankEvents(nearby, [event({ km: 7 })], POINT, NOW), []);
    });
  });

  it("#11 идёт с поздним входом — 76", () => {
    const yogaNovice = user({
      interests: [interest(SPORTS.yoga, L.Beginner)],
      preferredTimeRanges: WEEKDAY_MORNING,
    });
    const started = event({
      sport: SPORTS.yoga,
      km: 2,
      levelMin: L.Beginner,
      levelMax: L.Intermediate,
      beginnerFriendly: true,
      startsAt: msk("2026-10-22T09:30"),
      endsAt: msk("2026-10-22T11:00"),
      allowLateJoin: true,
    });
    const [result] = rankEvents(yogaNovice, [started], POINT, NOW);
    assertRanked(result, 76.37, 76, [
      "Вы занимаетесь: Йога",
      BEGINNER_LEVEL,
      "2 км от вас",
    ]);
  });

  it("#14 свой вариант «Падел» — только как «для новичков», 35", () => {
    const tennisFan = user({
      interests: [interest(SPORTS.tennis, L.Intermediate)],
      preferredTimeRanges: WEEKEND_MORNING,
    });
    const padel = event({ sport: SPORTS.padel, km: 3, beginnerFriendly: true });
    const [result] = rankEvents(tennisFan, [padel], POINT, NOW);
    assertRanked(result, 34.9, 35, [FOR_BEGINNERS, SAT_MORNING, "3 км от вас"]);
  });

  describe("#23 интерес без уровня — ожидание 0,97", () => {
    const noLevel = user({
      interests: [interest(SPORTS.football, null)],
      preferredTimeRanges: WEEKEND_MORNING,
    });
    const range = { km: 3, levelMin: L.Beginner, levelMax: L.Intermediate };

    it("а) «для новичков» — 74, причина «Подходит новичкам»", () => {
      const [result] = rankEvents(
        noLevel,
        [event({ ...range, beginnerFriendly: true })],
        POINT,
        NOW,
      );
      assertRanked(result, 74.3, 74, [FOOTBALL, FOR_BEGINNERS, SAT_MORNING]);
    });

    it("б) не «для новичков» — 74, у ожидания нет причины", () => {
      const [result] = rankEvents(noLevel, [event(range)], POINT, NOW);
      assertRanked(result, 74.3, 74, [FOOTBALL, SAT_MORNING, "3 км от вас"]);
    });
  });

  for (const [variant, level] of [
    ["а) Новичок", L.Beginner],
    ["б) без уровня", null],
  ] as const) {
    it(`#25 ${variant} — 60, указанный «Новичок» не ниже неуказанного`, () => {
      const yogi = user({ interests: [interest(SPORTS.yoga, level)] });
      const yoga = event({
        sport: SPORTS.yoga,
        km: 3,
        levelMin: L.Intermediate,
        levelMax: L.Advanced,
        beginnerFriendly: true,
      });
      const [result] = rankEvents(yogi, [yoga], POINT, NOW);
      assertRanked(result, 59.9, 60, [
        "Вы занимаетесь: Йога",
        FOR_BEGINNERS,
        "3 км от вас",
      ]);
    });
  }

  for (const [spotsLeft, text] of [
    [2, "Осталось 2 места"],
    [1, "Осталось 1 место"],
  ] as const) {
    it(`#8 spotsLeft = ${spotsLeft} — 60, «${text}»`, () => {
      const viewer = user({
        interests: [interest(SPORTS.football, L.Intermediate)],
      });
      const urgent = event({ km: 15, startsAt: TUE_14, spotsLeft });
      const [result] = rankEvents(viewer, [urgent], POINT, NOW);
      assertRanked(result, 59.88, 60, [FOOTBALL, INTERMEDIATE, text]);
    });
  }

  it("#22 допущенная организация, уровень сложнее — 47, две причины", () => {
    const runner = user({ interests: [interest(SPORTS.running, L.Beginner)] });
    const run = event({
      sport: SPORTS.running,
      organizationVerified: true,
      levelMin: L.Intermediate,
      levelMax: L.Advanced,
      km: 15,
      startsAt: TUE_14,
    });
    const [result] = rankEvents(runner, [run], POINT, NOW);
    assertRanked(result, 46.88, 47, [
      "Вы занимаетесь: Бег",
      "Проверенная организация",
    ]);
  });

  describe("#21 доля времени в «выходные утро»", () => {
    const viewer = user({
      interests: [interest(SPORTS.football, L.Intermediate)],
      preferredTimeRanges: WEEKEND_MORNING,
    });
    const withTime = [FOOTBALL, INTERMEDIATE, SAT_MORNING];
    const withDistance = [FOOTBALL, INTERMEDIATE, "3 км от вас"];
    const cases = [
      ["а) Сб 10:00", SAT_10, 1, 74.9, 75, withTime],
      [
        "б) Сб 11:00",
        msk("2026-10-24T11:00"),
        60 / 90,
        71.56,
        72,
        withDistance,
      ],
      [
        "в) Сб 11:30",
        msk("2026-10-24T11:30"),
        30 / 90,
        68.23,
        68,
        withDistance,
      ],
      ["г) Сб 12:00", msk("2026-10-24T12:00"), 0, 64.9, 65, withDistance],
      [
        "д) Сб 05:30",
        msk("2026-10-24T05:30"),
        60 / 90,
        71.56,
        72,
        withDistance,
      ],
      ["е) 07:00Z", new Date("2026-10-24T07:00:00Z"), 1, 74.9, 75, withTime],
      ["ж) Вт 14:00", TUE_14, 0, 64.9, 65, withDistance],
    ] as const;

    for (const [name, startsAt, share, raw, score, reasons] of cases) {
      it(`${name} — доля ${share.toFixed(2)}, ${score}`, () => {
        const item = event({ km: 3, startsAt });
        assert.ok(
          Math.abs(timeShare(item, WEEKEND_MORNING) - share) < 1e-9,
          "доля минут в удобном времени",
        );
        const [result] = rankEvents(viewer, [item], POINT, NOW);
        assertRanked(result, raw, score, [...reasons]);
      });
    }
  });
});
