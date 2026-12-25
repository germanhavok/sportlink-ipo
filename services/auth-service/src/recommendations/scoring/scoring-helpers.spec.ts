import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  event,
  msk,
  northOf,
  NOW,
  POINT,
  SAT_10,
  user,
  WEEKEND_MORNING,
} from "../../testing/recommendation-fixtures";
import { feedbackWeight, saturationMultiplier } from "./feedback";
import { distanceFactor, formatDistanceReason, haversineKm } from "./geo";
import { scoreEvent } from "./score-event";
import {
  eventWeekIntervals,
  formatTimeReason,
  overlapsWeeklyRanges,
  timeCategory,
  toWeekMinutes,
} from "./weekly-time";

describe("recommendations/scoring · время недели", () => {
  it("toWeekMinutes: по Москве, Пн 00:00 = 0", () => {
    assert.equal(toWeekMinutes(msk("2026-10-19T00:00")), 0);
    assert.equal(toWeekMinutes(SAT_10), 7200 + 600);
    assert.equal(toWeekMinutes(new Date("2026-10-24T07:00:00Z")), 7800);
    assert.equal(toWeekMinutes(msk("2026-10-25T23:59")), 10079);
  });

  it("eventWeekIntervals: через конец недели — два куска", () => {
    const late = event({
      startsAt: msk("2026-10-25T23:30"),
      durationMinutes: 60,
    });
    assert.deepEqual(eventWeekIntervals(late), [
      { from: 10050, to: 10080 },
      { from: 0, to: 30 },
    ]);
  });

  it("eventWeekIntervals: без endsAt и длительности — 60 минут; длиннее недели — вся неделя", () => {
    const noDuration = event({ durationMinutes: null });
    assert.deepEqual(eventWeekIntervals(noDuration), [
      { from: 7800, to: 7860 },
    ]);
    const long = event({ endsAt: msk("2026-11-07T10:00") });
    assert.deepEqual(eventWeekIntervals(long), [{ from: 0, to: 10080 }]);
    const broken = event({ endsAt: msk("2026-10-24T09:00") });
    assert.deepEqual(eventWeekIntervals(broken), []);
  });

  it("overlapsWeeklyRanges: полуоткрытые интервалы", () => {
    assert.equal(
      overlapsWeeklyRanges([{ from: 7920, to: 8000 }], WEEKEND_MORNING),
      false,
    );
    assert.equal(
      overlapsWeeklyRanges([{ from: 7919, to: 8000 }], WEEKEND_MORNING),
      true,
    );
  });

  it("formatTimeReason и timeCategory", () => {
    assert.equal(formatTimeReason(SAT_10), "суббота утром");
    assert.equal(
      formatTimeReason(msk("2026-10-23T19:00")),
      "пятница вечером",
    );
    assert.equal(
      formatTimeReason(msk("2026-10-21T13:00")),
      "среда днём",
    );
    assert.equal(
      formatTimeReason(msk("2026-10-27T05:30")),
      "вторник ночью",
    );
    assert.equal(timeCategory(SAT_10), "weekend:morning");
    assert.equal(timeCategory(msk("2026-10-25T09:00")), "weekend:morning");
    assert.equal(timeCategory(msk("2026-10-23T23:30")), "weekday:night");
  });

  it("причины используют московский день при переходе через полночь", () => {
    for (const instant of [
      "2026-10-25T21:30:00Z",
      "2026-10-26T00:30:00+03:00",
      "2026-10-26T04:30:00+07:00",
    ]) {
      assert.equal(
        formatTimeReason(new Date(instant)),
        "понедельник ночью",
      );
    }
    assert.equal(
      formatTimeReason(new Date("2026-10-26T03:30:00+07:00")),
      "воскресенье ночью",
    );
  });

  it("причины учитывают город и смену дня, сохраняя московские минуты недели", () => {
    const krasnoyarsk = { latitude: 56.0106, longitude: 92.8526 };
    const moscow = { latitude: 55.7558, longitude: 37.6173 };
    const sunday = msk("2026-10-25T22:30");
    assert.equal(formatTimeReason(sunday, moscow), "воскресенье вечером");
    assert.equal(formatTimeReason(sunday, krasnoyarsk), "понедельник ночью");
    assert.equal(toWeekMinutes(sunday), 9990);
    assert.equal(formatTimeReason(SAT_10, krasnoyarsk), "суббота днём");
    for (const coordinates of [undefined, {}, { latitude: null, longitude: null },
      { latitude: 0, longitude: 0 }, { latitude: NaN, longitude: Infinity },
      { latitude: 416.0106, longitude: 92.8526 }]) {
      assert.equal(formatTimeReason(SAT_10, coordinates), "суббота утром");
    }
    const result = scoreEvent(
      user({ preferredTimeRanges: WEEKEND_MORNING }),
      event({ ...krasnoyarsk, startsAt: SAT_10, locationType: "offline" }),
      POINT,
      NOW,
    );
    assert.equal(result.components.find(({ code }) => code === "time")?.text,
      "Суббота днём — вам удобно");
    for (const instant of [SAT_10, sunday, msk("2026-10-27T05:30")]) {
      assert.doesNotMatch(formatTimeReason(instant, krasnoyarsk), /\d{1,2}:\d{2}|по Москве/);
    }
  });

  it("причины офлайн и онлайн сверяют удобное время по Москве", () => {
    const viewer = user({ preferredTimeRanges: [{ from: 0, to: 60 }] });
    for (const locationType of ["offline", "online"] as const) {
      const scored = scoreEvent(
        viewer,
        event({
          locationType,
          startsAt: new Date("2026-10-26T04:30:00+07:00"),
          endsAt: null,
          durationMinutes: 30,
        }),
        POINT,
        NOW,
      );
      assert.equal(
        scored.components.find(({ code }) => code === "time")?.text,
        "Понедельник ночью — вам удобно",
      );
    }
  });
});

describe("recommendations/scoring · расстояние и отказы", () => {
  it("haversineKm и distanceFactor", () => {
    assert.ok(Math.abs(haversineKm(POINT, northOf(3)) - 3) < 1e-9);
    assert.equal(distanceFactor(5, 10), 0.5);
    assert.equal(distanceFactor(2, 3), 0.5);
  });

  it("formatDistanceReason: десятичная запятая, без «,0»", () => {
    assert.equal(formatDistanceReason(1), "1 км от вас");
    assert.equal(formatDistanceReason(1.04), "1 км от вас");
    assert.equal(formatDistanceReason(1.46), "1,5 км от вас");
    assert.equal(formatDistanceReason(0.04), "0 км от вас");
  });

  it("feedbackWeight: полураспад 21 день, окно 90 дней", () => {
    const at = (days: number) => new Date(NOW.getTime() - days * 86_400_000);
    assert.equal(feedbackWeight(at(0), NOW), 1);
    assert.equal(feedbackWeight(at(21), NOW), 0.5);
    assert.ok(feedbackWeight(at(90), NOW) > 0);
    assert.equal(feedbackWeight(at(91), NOW), 0);
    assert.equal(saturationMultiplier(0), 1);
    assert.equal(saturationMultiplier(1.7), 0);
    assert.equal(saturationMultiplier(5), 0);
  });
});
