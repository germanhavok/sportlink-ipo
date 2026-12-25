import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  event,
  interest,
  L,
  NOW,
  POINT,
  SPORTS,
  user,
  WEEKEND_MORNING,
} from "../../testing/recommendation-fixtures";
import { coldStartRank, rankEvents, selectReasons } from "./rank";
import { scoreEvent } from "./score-event";
import { feedbackMultipliers } from "./feedback";
import { scoreCandidate, CandidateProfile, CandidateEvent } from "./candidates";

const group = { id: 1, name: "Люди 65+" };
const adapted = event({ specialGroupId: group.id, specialGroup: group });
const viewer = user({
  interests: [interest(SPORTS.football, L.Intermediate)],
  preferredSpecialGroupIds: [1, 2],
});

describe("04 · адаптация: приватный мягкий бонус", () => {
  it("SG1: ровно +10; SG4: остальные события остаются, без предпочтений прежний результат", () => {
    const plain = scoreEvent(viewer, event(), POINT, NOW);
    const boosted = scoreEvent(viewer, adapted, POINT, NOW);
    assert.ok(Math.abs(boosted.score - plain.score - 10) < 1e-9);
    const noPreference = user({ ...viewer, preferredSpecialGroupIds: [] });
    assert.equal(
      scoreEvent(noPreference, adapted, POINT, NOW).score,
      plain.score,
    );
    assert.equal(
      scoreEvent(
        user({ ...viewer, preferredSpecialGroupIds: [99] }),
        adapted,
        POINT,
        NOW,
      ).score,
      plain.score,
    );
    assert.equal(
      rankEvents(viewer, [adapted, event({ id: 2 })], POINT, NOW).length,
      2,
    );
    assert.equal(rankEvents(viewer, [adapted], POINT, NOW)[0].score, 78);
    assert.equal(
      rankEvents(noPreference, [adapted], POINT, NOW)[0].reasons.some(
        (r) => r.code === "special_group",
      ),
      false,
    );
  });

  it("SG2/SG3: бонус до множителей ожидания и оценки", () => {
    const waiting = { ...adapted, spotsLeft: 0, waitlistEnabled: true };
    const multipliers = {
      ...feedbackMultipliers(viewer, NOW),
      rating: () => 1.05,
    };
    const plain = scoreEvent(viewer, event(), POINT, NOW).score;
    assert.ok(
      Math.abs(
        scoreEvent(viewer, waiting, POINT, NOW, multipliers).score -
          (plain + 10) * 0.8 * 1.05,
      ) < 1e-9,
    );
  });

  it("SG5: причина с весом 10 после времени и до срочности; обычное ограничение трёх", () => {
    const scored = scoreEvent(
      user({
        preferredSpecialGroupIds: [1],
        preferredTimeRanges: WEEKEND_MORNING,
      }),
      { ...adapted, latitude: null, longitude: null, spotsLeft: 1 },
      POINT,
      NOW,
    );
    assert.deepEqual(
      selectReasons(scored.components).map((r) => r.code),
      ["time", "special_group", "spots"],
    );
    assert.equal(
      selectReasons(scored.components)[1].text,
      "Подходит для: Люди 65+",
    );
  });

  it("SG6: cold-start +10 только вошедшему; прежние причины сохранены", () => {
    const plain = coldStartRank([adapted], POINT, 10, NOW)[0];
    const boosted = coldStartRank(
      [adapted],
      POINT,
      10,
      NOW,
      10,
      user({ preferredSpecialGroupIds: [1] }),
    )[0];
    assert.equal(boosted.rawScore, plain.rawScore + 10);
    assert.deepEqual(boosted.reasons, [
      ...plain.reasons,
      { code: "special_group", text: "Подходит для: Люди 65+" },
    ]);
    const guestWithPreference = coldStartRank(
      [adapted],
      POINT,
      10,
      NOW,
      10,
      user({ userId: null, preferredSpecialGroupIds: [1] }),
    )[0];
    assert.deepEqual(guestWithPreference, plain);
  });

  it("SG7/SG8: обе формулы ограничены 100; архивность группы не убирает совпадение", () => {
    const archivedGroup = { ...group, isArchived: true };
    const full = {
      ...adapted,
      specialGroup: archivedGroup,
      beginnerFriendly: true,
      startsAt: new Date(NOW.getTime() + 1),
      latitude: POINT.lat,
      longitude: POINT.lng,
      organizationVerified: true,
      spotsLeft: 1,
      participantsCount: 10,
      roleSlots: [{ code: "g", name: "Вратарь", capacity: 1, taken: 0 }],
    };
    const fullViewer = user({
      ...viewer,
      interests: [interest(SPORTS.football, L.Intermediate, ["g"])],
      preferredTimeRanges: [{ from: 0, to: 10080 }],
    });
    assert.equal(scoreEvent(fullViewer, full, POINT, NOW).score, 100);
    assert.equal(
      coldStartRank([full], POINT, 10, NOW, 10, fullViewer)[0].score,
      100,
    );
    assert.equal(
      scoreEvent(
        viewer,
        { ...adapted, specialGroup: archivedGroup },
        POINT,
        NOW,
      ).components.find((c) => c.code === "special_group")?.points,
      10,
    );
  });

  it("SG9: приватная настройка не меняет подбор кандидатов", () => {
    const candidate: CandidateProfile = {
      userId: 3,
      name: "Участник",
      level: L.Intermediate,
      roleCodes: [],
      preferredTimeRanges: [],
      attendedOrganizer: false,
    };
    const target: CandidateEvent = {
      sportName: "Футбол",
      startsAt: adapted.startsAt,
      endsAt: null,
      durationMinutes: 90,
      levelMin: null,
      levelMax: null,
      roleSlots: [],
      teams: [],
      roleNames: {},
    };
    assert.deepEqual(
      scoreCandidate(
        { ...candidate, ...{ preferredSpecialGroupIds: [1] } },
        target,
        [],
      ),
      scoreCandidate(candidate, target, []),
    );
    assert.equal("preferredSpecialGroupIds" in candidate, false);
  });
});
