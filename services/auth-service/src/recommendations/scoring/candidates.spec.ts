import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  L,
  msk,
  SAT_10,
  WEEKDAY_EVENING,
  WEEKEND_MORNING,
} from "../../testing/recommendation-fixtures";
import {
  CandidateEvent,
  CandidateProfile,
  knownRoleCodes,
  levelsInRange,
  missingRoles,
  rankCandidates,
  scoreCandidate,
} from "./candidates";

/** Футбол, Сб 10:00–11:30 МСК, Любитель–Опытный, вратарь: 1 место из 2 свободно. */
function footballEvent(
  overrides: Partial<CandidateEvent> = {},
): CandidateEvent {
  return {
    sportName: "Футбол",
    startsAt: SAT_10,
    endsAt: new Date(SAT_10.getTime() + 90 * 60_000),
    durationMinutes: null,
    levelMin: L.Intermediate,
    levelMax: null,
    roleSlots: [
      {
        code: "goalkeeper",
        name: "Вратарь",
        teamId: null,
        capacity: 2,
        taken: 1,
      },
    ],
    teams: [],
    roleNames: { goalkeeper: "Вратарь", defender: "Защитник" },
    ...overrides,
  };
}

function candidate(
  userId: number,
  overrides: Partial<CandidateProfile> = {},
): CandidateProfile {
  return {
    userId,
    name: `Участник ${userId}`,
    level: null,
    roleCodes: [],
    preferredTimeRanges: [],
    attendedOrganizer: false,
    ...overrides,
  };
}

const GOALKEEPER = [{ code: "goalkeeper", name: "Вратарь" }];

describe("E3: подбор кандидатов организатору — чистые функции", () => {
  it("причина удобного времени в Красноярске использует местную часть суток", () => {
    const result = scoreCandidate(
      candidate(1, { preferredTimeRanges: WEEKEND_MORNING }),
      footballEvent({ latitude: 56.0106, longitude: 92.8526 }),
      [],
    );
    assert.equal(result.score, 20);
    assert.deepEqual(result.reasons, [{ code: "time", text: "Удобное время: суббота днём" }]);
    assert.doesNotMatch(result.reasons[0].text, /\d{1,2}:\d{2}|по Москве/);
  });

  it("баллы: уровень +40, роль +30, время +20, организатор +10; до трёх причин по весу", () => {
    const event = footballEvent();
    const full = scoreCandidate(
      candidate(1, {
        level: L.Intermediate,
        roleCodes: ["goalkeeper"],
        preferredTimeRanges: WEEKEND_MORNING,
        attendedOrganizer: true,
      }),
      event,
      GOALKEEPER,
    );
    assert.equal(full.score, 100);
    assert.deepEqual(full.reasons, [
      { code: "level", text: "Уровень: Любитель" },
      { code: "role", text: "Роль: вратарь" },
      { code: "time", text: "Удобное время: суббота утром" },
    ]);

    const organizerOnly = scoreCandidate(
      candidate(2, { level: L.Beginner, attendedOrganizer: true }),
      event,
      GOALKEEPER,
    );
    assert.equal(organizerOnly.score, 10);
    assert.deepEqual(organizerOnly.reasons, [
      { code: "organizer", text: "Приходит на ваши мероприятия" },
    ]);
  });

  it("без совпадений — 0 баллов и причина «Занимается: <вид спорта>»", () => {
    const result = scoreCandidate(candidate(3), footballEvent(), GOALKEEPER);
    assert.deepEqual(result, {
      score: 0,
      reasons: [{ code: "sport", text: "Занимается: Футбол" }],
    });
  });

  it("уровень: неизвестный не даёт баллов, при открытом диапазоне подходит любой известный", () => {
    const open = footballEvent({ levelMin: null, levelMax: null });
    assert.equal(scoreCandidate(candidate(1), open, []).score, 0);
    for (const level of Object.values(L))
      assert.equal(scoreCandidate(candidate(1, { level }), open, []).score, 40);
    const narrow = footballEvent({
      levelMin: L.Beginner,
      levelMax: L.Beginner,
    });
    assert.equal(
      scoreCandidate(candidate(1, { level: L.Intermediate }), narrow, []).score,
      0,
    );
    assert.deepEqual(levelsInRange(narrow), [L.Beginner]);
    assert.deepEqual(levelsInRange(footballEvent()), [
      L.Intermediate,
      L.Advanced,
    ]);
    assert.deepEqual(levelsInRange(open), [
      L.Beginner,
      L.Intermediate,
      L.Advanced,
    ]);
  });

  it("роль считается, только если её не хватает", () => {
    const defender = candidate(1, { roleCodes: ["defender"] });
    assert.equal(
      scoreCandidate(defender, footballEvent(), GOALKEEPER).score,
      0,
    );
    const goalie = candidate(2, { roleCodes: ["defender", "goalkeeper"] });
    assert.equal(scoreCandidate(goalie, footballEvent(), []).score, 0);
    assert.equal(scoreCandidate(goalie, footballEvent(), GOALKEEPER).score, 30);
  });

  it("время: пересечение интервала мероприятия с удобным временем (полуоткрытые интервалы)", () => {
    const ranges = { preferredTimeRanges: WEEKEND_MORNING };
    const at = (local: string) =>
      footballEvent({
        startsAt: msk(local),
        endsAt: null,
        durationMinutes: 90,
      });
    assert.equal(
      scoreCandidate(candidate(1, ranges), at("2026-10-24T11:00"), []).score,
      20,
    );
    // Сб 12:00 начинается ровно на границе «утра» — не пересекается.
    assert.equal(
      scoreCandidate(candidate(1, ranges), at("2026-10-24T12:00"), []).score,
      0,
    );
    assert.equal(
      scoreCandidate(
        candidate(1, { preferredTimeRanges: WEEKDAY_EVENING }),
        footballEvent(),
        [],
      ).score,
      0,
    );
  });

  it("причина кандидата сохраняет московский день после полуночи в Красноярске", () => {
    const scored = scoreCandidate(
      candidate(1, { preferredTimeRanges: [{ from: 10020, to: 10080 }] }),
      footballEvent({
        startsAt: new Date("2026-10-26T03:30:00+07:00"),
        endsAt: null,
        durationMinutes: 30,
      }),
      [],
    );
    assert.deepEqual(scored.reasons, [
      { code: "time", text: "Удобное время: воскресенье ночью" },
    ]);
  });

  it("недостающие роли: свободные слоты и «Ищем: …» у команд с местами, с фильтром по команде", () => {
    const event = footballEvent({
      roleSlots: [
        {
          code: "goalkeeper",
          name: "Вратарь",
          teamId: 1,
          capacity: 1,
          taken: 1,
        },
        {
          code: "goalkeeper",
          name: "Вратарь",
          teamId: 2,
          capacity: 1,
          taken: 0,
        },
      ],
      teams: [
        { id: 1, capacity: 5, membersCount: 3, lookingFor: ["defender"] },
        { id: 2, capacity: 5, membersCount: 5, lookingFor: ["defender"] },
        { id: 3, capacity: null, membersCount: 9, lookingFor: ["forward"] },
      ],
    });
    assert.deepEqual(missingRoles(event), [
      { code: "goalkeeper", name: "Вратарь" },
      { code: "defender", name: "Защитник" },
      { code: "forward", name: "forward" },
    ]);
    assert.deepEqual(missingRoles(event, 1), [
      { code: "defender", name: "Защитник" },
    ]);
    assert.deepEqual(missingRoles(event, 2), [
      { code: "goalkeeper", name: "Вратарь" },
    ]);
    assert.deepEqual([...knownRoleCodes(event)].sort(), [
      "defender",
      "forward",
      "goalkeeper",
    ]);
    assert.deepEqual(
      missingRoles(
        footballEvent({
          roleSlots: [
            {
              code: "goalkeeper",
              name: "Вратарь",
              teamId: null,
              capacity: 2,
              taken: 2,
            },
          ],
        }),
      ),
      [],
    );
  });

  it("порядок: баллы по убыванию, при равенстве — по id; limit по умолчанию 10, максимум 50", () => {
    const event = footballEvent();
    const ranked = rankCandidates(
      [
        candidate(6),
        candidate(5, {
          level: L.Advanced,
          preferredTimeRanges: WEEKDAY_EVENING,
        }),
        candidate(4, { attendedOrganizer: true }),
        candidate(3, { level: L.Beginner, roleCodes: ["goalkeeper"] }),
        candidate(2, {
          level: L.Intermediate,
          roleCodes: ["defender"],
          preferredTimeRanges: WEEKEND_MORNING,
        }),
        candidate(1, {
          level: L.Intermediate,
          roleCodes: ["goalkeeper"],
          preferredTimeRanges: WEEKEND_MORNING,
          attendedOrganizer: true,
        }),
        candidate(7, { level: L.Advanced }),
      ],
      event,
      GOALKEEPER,
    );
    assert.deepEqual(
      ranked.map((item) => [item.candidate.userId, item.score]),
      [
        [1, 100],
        [2, 60],
        [5, 40],
        [7, 40],
        [3, 30],
        [4, 10],
        [6, 0],
      ],
    );
    const many = Array.from({ length: 60 }, (_, index) => candidate(index + 1));
    assert.equal(rankCandidates(many, event, []).length, 10);
    assert.equal(rankCandidates(many, event, [], 3).length, 3);
    assert.equal(rankCandidates(many, event, [], 100).length, 50);
  });
});
