import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ParticipationStatus } from "../../participations/participation-status.enum";
import {
  active,
  assertRanked,
  event,
  FRI_19,
  interest,
  L,
  msk,
  NOW,
  POINT,
  SPORTS,
  user,
  WEEKDAY_EVENING,
} from "../../testing/recommendation-fixtures";
import { coldStartRank, diversify, normalizeLimit, rankEvents } from "./rank";
import { RankedEvent, RecEvent } from "./scoring.types";

const ids = (items: readonly RankedEvent[]) =>
  items.map((item) => item.event.id);

describe("04 · выдача: порядок, равные баллы, разнообразие", () => {
  it("#15 равные S и время → по id; позже по времени — ниже", () => {
    const chessFan = user({
      interests: [interest(SPORTS.chess, L.Intermediate)],
      preferredTimeRanges: WEEKDAY_EVENING,
    });
    const chess = (
      id: number,
      overrides: Partial<RecEvent> & { km?: number },
    ) =>
      event({
        id,
        sport: SPORTS.chess,
        startsAt: FRI_19,
        levelMin: L.Intermediate,
        levelMax: L.Advanced,
        ...overrides,
      });
    const results = rankEvents(
      chessFan,
      [
        chess(21, { km: 4 }),
        chess(14, { locationType: "online" }),
        chess(9, { locationType: "online" }),
        chess(5, { locationType: "online", startsAt: msk("2026-10-23T20:00") }),
      ],
      POINT,
      NOW,
    );
    assert.deepEqual(ids(results), [9, 14, 5, 21]);
    for (const item of results.slice(0, 3)) {
      assert.ok(Math.abs(item.rawScore - 75.05) <= 0.01);
    }
    assert.ok(Math.abs(results[3].rawScore - 73.62) <= 0.01);
  });

  const scored = (id: number, sportId: number, score: number): RankedEvent => ({
    event: event({
      id,
      sport: { id: sportId, name: `#${sportId}`, isAdminDefined: true },
    }),
    score,
    rawScore: score,
    reasons: [],
  });
  const FOOTBALL = 1;
  const RUNNING = 2;
  const PADEL = 100;

  it("#16 не больше трёх одного вида подряд в первой десятке", () => {
    const input = [
      scored(1, FOOTBALL, 95),
      scored(2, FOOTBALL, 90),
      scored(3, FOOTBALL, 85),
      scored(4, FOOTBALL, 80),
      scored(5, FOOTBALL, 75),
      scored(6, RUNNING, 40),
    ];
    assert.deepEqual(ids(diversify(input, 10)), [1, 2, 3, 6, 4, 5]);
  });

  it("#16.1 другого вида нет — порядок не меняется", () => {
    const input = [95, 90, 85, 80, 75].map((s, i) =>
      scored(i + 1, FOOTBALL, s),
    );
    assert.deepEqual(ids(diversify(input, 10)), [1, 2, 3, 4, 5]);
  });

  it("#16.2 свой вариант — отдельный вид: 90 × 0,85 = 76,5 < 80", () => {
    const input = [
      scored(1, FOOTBALL, 95),
      scored(2, FOOTBALL, 90),
      scored(3, FOOTBALL, 85),
      scored(10, PADEL, 80),
      scored(4, FOOTBALL, 75),
    ];
    assert.deepEqual(ids(diversify(input, 10)), [1, 10, 2, 3, 4]);
  });

  it("#16.4 в ответе исходный score, не уменьшенный", () => {
    const input = [
      scored(1, FOOTBALL, 95),
      scored(2, FOOTBALL, 80),
      scored(3, RUNNING, 70),
    ];
    const result = diversify(input, 10);
    assert.deepEqual(ids(result), [1, 3, 2]);
    assert.equal(result[2].score, 80);
  });

  it("#16.3 60 подходящих: без limit — 10, limit=100 — 50", () => {
    const viewer = user({
      interests: [interest(SPORTS.football, L.Intermediate)],
    });
    const events = Array.from({ length: 60 }, (_, i) => event({ id: i + 1 }));
    assert.equal(rankEvents(viewer, events, POINT, NOW).length, 10);
    assert.equal(rankEvents(viewer, events, POINT, NOW, 100).length, 50);
    assert.equal(normalizeLimit(undefined), 10);
    assert.equal(normalizeLimit(0), 1);
    assert.equal(normalizeLimit(25.7), 25);
  });
});

describe("04 · холодный старт", () => {
  const coldEvents = [
    event({
      id: 1,
      sport: SPORTS.running,
      beginnerFriendly: true,
      startsAt: msk("2026-10-24T11:00"),
      km: 4,
      participantsCount: 7,
    }),
    event({
      id: 3,
      sport: SPORTS.yoga,
      beginnerFriendly: true,
      startsAt: FRI_19,
      km: 6,
      participantsCount: 2,
    }),
    event({
      id: 4,
      sport: SPORTS.chess,
      startsAt: msk("2026-10-22T18:00"),
      km: 1,
      participantsCount: 9,
    }),
    event({ id: 5, beginnerFriendly: true, km: 25 }),
    event({
      id: 6,
      sport: SPORTS.esports,
      locationType: "online",
      beginnerFriendly: true,
      startsAt: msk("2026-10-25T12:00"),
      participantsCount: 5,
    }),
    event({
      id: 2,
      sport: SPORTS.running,
      beginnerFriendly: true,
      startsAt: msk("2026-10-24T11:00"),
      km: 3,
      participantsCount: 3,
    }),
  ];
  const BEGINNERS = "Подходит новичкам";

  it("#3 гость: G1, G5, G2, G6, G3; G4 дальше 20 км не показывается", () => {
    const results = coldStartRank(coldEvents, POINT, 10, NOW);
    assert.deepEqual(ids(results), [1, 6, 3, 2, 4]);
    assertRanked(results[0], 80.63, 81, [BEGINNERS, "Популярно"]);
    assertRanked(results[1], 77.33, 77, [BEGINNERS, "Популярно"]);
    assertRanked(results[2], 74.06, 74, [BEGINNERS, "Скоро"]);
    assertRanked(results[3], 77.82, 78, [BEGINNERS]);
    assertRanked(results[4], 55.56, 56, ["Скоро", "Популярно"]);
  });

  it("#3.1 вошёл без интересов — тот же расчёт, учитываются его записи", () => {
    const viewer = user({
      participations: [active(1, ParticipationStatus.Confirmed)],
    });
    const results = coldStartRank(
      coldEvents,
      POINT,
      viewer.radiusKm,
      NOW,
      10,
      viewer,
    );
    assert.deepEqual(ids(results), [2, 6, 3, 4]);
    const wider = coldStartRank(coldEvents, POINT, 20, NOW, 10, user());
    assert.ok(ids(wider).includes(5), "радиус из профиля: 25 км ≤ 2·20");
  });

  it("#3.2 есть интерес — не холодный старт: G3 68", () => {
    const chessFan = user({
      interests: [interest(SPORTS.chess, L.Intermediate)],
    });
    const g3 = coldEvents.find((item) => item.id === 4)!;
    const [result] = rankEvents(chessFan, [g3], POINT, NOW);
    assertRanked(result, 68.06, 68, [
      "Вы занимаетесь: Шахматы",
      "Ваш уровень: Любитель",
      "1 км от вас",
    ]);
  });
});
