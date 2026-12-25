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
} from "../../testing/recommendation-fixtures";
import { coldStartRank, rankEvents } from "./rank";
import { eventDistanceKm, scoreEvent } from "./score-event";
import { GeoPoint, RecEvent, RecommendationEligibility } from "./scoring.types";

const viewer = user({ interests: [interest(SPORTS.football, L.Intermediate)] });
const rankers = {
  personal: (
    events: RecEvent[],
    point: GeoPoint | null,
    options: RecommendationEligibility = {},
  ) => rankEvents(viewer, events, point, NOW, 50, options),
  cold: (
    events: RecEvent[],
    point: GeoPoint | null,
    options: RecommendationEligibility = {},
  ) =>
    coldStartRank(events, point, viewer.radiusKm, NOW, 50, undefined, options),
};

describe("рекомендации: явный возраст и точка поиска", () => {
  it("без точки не вычисляет расстояние и не начисляет его компонент", () => {
    for (const candidate of [
      event(),
      event({ locationType: "online", latitude: null, longitude: null }),
    ]) {
      assert.equal(eventDistanceKm(candidate, null), null);
      const distance = scoreEvent(viewer, candidate, null, NOW).components.find(
        (item) => item.code === "distance" || item.code === "online",
      );
      assert.equal(distance?.points, 0);
    }
  });

  for (const [name, rank] of Object.entries(rankers)) {
    describe(name, () => {
      it("без точки не подставляет Москву и не отсекает дальнее мероприятие", () => {
        const candidate = event({ km: 3000 });
        assert.equal(rank([candidate], null).length, 1);
        assert.equal(rank([candidate], POINT).length, 0);
      });

      it("проверяет границы возраста включительно только при переданном возрасте", () => {
        const candidate = event({ minAge: 20, maxAge: 30 });
        assert.equal(rank([candidate], POINT).length, 1);
        for (const age of [20, 30])
          assert.equal(rank([candidate], POINT, { age }).length, 1);
        for (const age of [19, 31])
          assert.equal(rank([candidate], POINT, { age }).length, 0);
      });

      it("предпочтительный радиус мягкий, прежний режим сохраняет 2× радиус", () => {
        const candidate = event({ km: 30 });
        assert.equal(rank([candidate], POINT).length, 0);
        assert.equal(
          rank([candidate], POINT, { radiusMode: "preferred" }).length,
          1,
        );
      });

      it("строгий радиус включает только известные офлайн-координаты внутри радиуса", () => {
        const candidates = [
          event({ id: 1, km: 9.99 }),
          event({ id: 2, km: 10.01 }),
          event({ id: 3, latitude: null, longitude: null }),
          event({
            id: 4,
            locationType: "online",
            latitude: null,
            longitude: null,
          }),
        ];
        assert.deepEqual(
          rank(candidates, POINT, { radiusMode: "strict" })
            .map((item) => item.event.id)
            .sort(),
          [1, 4],
        );
        assert.deepEqual(rank(candidates, null, { radiusMode: "strict" }), []);
      });

      it("без координат мероприятия расстояние неизвестно, а мягкий и прежний режимы его сохраняют", () => {
        const candidate = event({ latitude: null, longitude: null });
        assert.equal(eventDistanceKm(candidate, POINT), null);
        assert.equal(rank([candidate], POINT).length, 1);
        assert.equal(
          rank([candidate], POINT, { radiusMode: "preferred" }).length,
          1,
        );
      });
    });
  }
});
