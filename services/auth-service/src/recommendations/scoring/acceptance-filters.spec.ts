import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ParticipationStatus } from "../../participations/participation-status.enum";
import {
  active,
  assertRanked,
  event,
  interest,
  L,
  msk,
  NOW,
  POINT,
  refusal,
  SAT_10,
  SPORTS,
  user,
  WEEKEND_MORNING,
} from "../../testing/recommendation-fixtures";
import { FeedbackReason } from "../feedback.enums";
import { rankEvents } from "./rank";
import { scoreEvent } from "./score-event";

const SPORT = "Вы занимаетесь: Футбол";
const LEVEL = "Ваш уровень: Любитель";
const KM_1 = "1 км от вас";
const SAT_MORNING = "Суббота утром — вам удобно";

const footballFan = (overrides = {}) =>
  user({
    interests: [interest(SPORTS.football, L.Intermediate)],
    ...overrides,
  });

describe("04 · жёсткие фильтры и порог", () => {
  for (const status of [
    ParticipationStatus.Confirmed,
    ParticipationStatus.Pending,
    ParticipationStatus.Waitlisted,
  ]) {
    it(`#4 активное участие ${status} — не показывается`, () => {
      const viewer = footballFan({ participations: [active(1, status)] });
      assert.deepEqual(rankEvents(viewer, [event()], POINT, NOW), []);
    });
  }

  it("#4.1 сам отменил участие — показывается, 68", () => {
    const viewer = footballFan({
      participations: [active(1, ParticipationStatus.Cancelled)],
    });
    const [result] = rankEvents(viewer, [event()], POINT, NOW);
    assertRanked(result, 68.06, 68, [SPORT, LEVEL, KM_1]);
  });

  it("#5а заблокирован на мероприятии — не показывается", () => {
    const viewer = footballFan({ bannedEventIds: [1] });
    assert.deepEqual(rankEvents(viewer, [event()], POINT, NOW), []);
  });

  it("#5б автор мероприятия — не показывается", () => {
    assert.deepEqual(
      rankEvents(footballFan(), [event({ organizerUserId: 1 })], POINT, NOW),
      [],
    );
  });

  it("#5в отметил «Не подходит» на этом мероприятии — не показывается", () => {
    const viewer = footballFan({
      feedback: [refusal(FeedbackReason.Other, 1, { eventId: 1 })],
    });
    assert.deepEqual(rankEvents(viewer, [event()], POINT, NOW), []);
  });

  for (const status of ["cancelled", "unpublished", "deleted"] as const) {
    it(`#5.1 статус ${status} — не показывается`, () => {
      assert.deepEqual(
        rankEvents(footballFan(), [event({ status })], POINT, NOW),
        [],
      );
    });
  }

  it("#7а 30 км при радиусе 10 — не показывается (> 2·R)", () => {
    const viewer = footballFan({ preferredTimeRanges: WEEKEND_MORNING });
    assert.deepEqual(rankEvents(viewer, [event({ km: 30 })], POINT, NOW), []);
  });

  it("#7б 15 км — 67, расстояние без причины", () => {
    const viewer = footballFan({ preferredTimeRanges: WEEKEND_MORNING });
    const [result] = rankEvents(viewer, [event({ km: 15 })], POINT, NOW);
    assertRanked(result, 66.88, 67, [SPORT, LEVEL, SAT_MORNING]);
  });

  const yogaNovice = user({ interests: [interest(SPORTS.yoga, L.Beginner)] });

  it("#12а началось без позднего входа — не показывается", () => {
    const started = event({
      sport: SPORTS.yoga,
      startsAt: msk("2026-10-22T09:30"),
    });
    assert.deepEqual(rankEvents(yogaNovice, [started], POINT, NOW), []);
  });

  it("#12б поздний вход, но уже закончилось — не показывается", () => {
    const finished = event({
      sport: SPORTS.yoga,
      startsAt: msk("2026-10-22T08:00"),
      endsAt: msk("2026-10-22T09:30"),
      allowLateJoin: true,
    });
    assert.deepEqual(rankEvents(yogaNovice, [finished], POINT, NOW), []);
  });

  it("#8.1а мест нет, лист ожидания выключен — не показывается", () => {
    assert.deepEqual(
      rankEvents(footballFan(), [event({ spotsLeft: 0 })], POINT, NOW),
      [],
    );
  });

  it("#8.1б,в лист ожидания ×0,8 — ниже мероприятия со свободными местами", () => {
    const waitlist = event({ id: 1, spotsLeft: 0, waitlistEnabled: true });
    const free = event({ id: 2, spotsLeft: 5 });
    const results = rankEvents(footballFan(), [waitlist, free], POINT, NOW);
    assert.deepEqual(
      results.map((item) => item.event.id),
      [2, 1],
    );
    assertRanked(results[0], 68.06, 68, [SPORT, LEVEL, KM_1]);
    assertRanked(results[1], 54.45, 54, [SPORT, LEVEL, KM_1]);
  });

  const chessFan = user({
    interests: [interest(SPORTS.chess, L.Intermediate)],
    preferredTimeRanges: WEEKEND_MORNING,
  });

  it("#24а чужой вид не «для новичков» — не показывается", () => {
    assert.deepEqual(rankEvents(chessFan, [event()], POINT, NOW), []);
  });

  it("#24б чужой вид «для новичков» — 38", () => {
    const yoga = event({ sport: SPORTS.yoga, beginnerFriendly: true });
    const [result] = rankEvents(chessFan, [yoga], POINT, NOW);
    assertRanked(result, 38.06, 38, ["Подходит новичкам", KM_1, SAT_MORNING]);
  });

  it("#26 два «не мой спорт» — S = 9,90 ниже порога, не показывается", () => {
    const viewer = user({
      interests: [interest(SPORTS.running, L.Intermediate)],
      feedback: [
        refusal(FeedbackReason.NotMySport, 1, { sportId: SPORTS.running.id }),
        refusal(FeedbackReason.NotMySport, 3, { sportId: SPORTS.running.id }),
      ],
    });
    const run = event({ sport: SPORTS.running, km: 3, startsAt: SAT_10 });
    assert.ok(
      Math.abs(scoreEvent(viewer, run, POINT, NOW).score - 9.9) <= 0.01,
    );
    assert.deepEqual(rankEvents(viewer, [run], POINT, NOW), []);
  });
});
