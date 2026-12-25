import { feedbackMultipliers } from "./feedback";
import { distanceFactor } from "./geo";
import {
  COLD_START_POPULAR_MIN,
  COLD_START_SOON_HALF_LIFE_HOURS,
  COLD_START_SOON_HOURS,
  COLD_START_WEIGHTS,
  DEFAULT_LIMIT,
  DIVERSITY_DECAY,
  MAX_LIMIT,
  MAX_SCORE,
  SPECIAL_GROUP_BONUS,
  MAX_REASONS,
  MAX_SAME_SPORT_RUN,
  ONLINE_DISTANCE_FACTOR,
  SAME_SPORT_RUN_WINDOW,
  SCORE_THRESHOLD,
} from "./scoring.constants";
import {
  GeoPoint,
  RankedEvent,
  Reason,
  RecEvent,
  RecUser,
  RecommendationEligibility,
  ScoreComponent,
} from "./scoring.types";
import {
  eventDistanceKm,
  matchesSpecialGroup,
  passesHardFilters,
  scoreEvent,
} from "./score-event";

const HOUR_MS = 60 * 60 * 1000;

/** `limit`: по умолчанию 10, не больше 50 (без ошибки), не меньше 1. */
export function normalizeLimit(limit?: number | null): number {
  if (limit === undefined || limit === null || !Number.isFinite(limit))
    return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit)));
}

/** До трёх причин с наибольшими баллами; при равенстве — в порядке строк шага 2. */
export function selectReasons(components: readonly ScoreComponent[]): Reason[] {
  return components
    .filter(
      (item): item is ScoreComponent & { text: string } => item.text !== null,
    )
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.points - a.item.points || a.index - b.index)
    .slice(0, MAX_REASONS)
    .map(({ item }) => ({ code: item.code, text: item.text }));
}

/** Порядок без разнообразия: `S` desc, затем `startsAt` asc, затем `id`. */
function compareRanked(a: RankedEvent, b: RankedEvent): number {
  return (
    b.rawScore - a.rawScore ||
    a.event.startsAt.getTime() - b.event.startsAt.getTime() ||
    a.event.id - b.event.id
  );
}

/**
 * Разнообразие (шаг 4): жадно берём максимум `S · 0,85^k`, где `k` — сколько
 * мероприятий этого вида спорта уже выбрано; в первой десятке не больше трёх
 * одного вида подряд, если есть другой. Вход отсортирован `compareRanked`.
 */
export function diversify<E extends RecEvent>(
  sorted: readonly RankedEvent<E>[],
  limit: number,
): RankedEvent<E>[] {
  const remaining = [...sorted];
  const picked: RankedEvent<E>[] = [];
  const perSport = new Map<number, number>();
  const adjusted = (item: RankedEvent<E>) =>
    item.rawScore * DIVERSITY_DECAY ** (perSport.get(item.event.sport.id) ?? 0);
  const bestIndex = (accept: (item: RankedEvent<E>) => boolean) => {
    let best = -1;
    remaining.forEach((item, index) => {
      if (
        accept(item) &&
        (best < 0 || adjusted(item) > adjusted(remaining[best]))
      )
        best = index;
    });
    return best;
  };

  while (remaining.length > 0 && picked.length < limit) {
    let index = bestIndex(() => true);
    const sportId = remaining[index].event.sport.id;
    const run = picked.slice(-MAX_SAME_SPORT_RUN);
    if (
      picked.length < SAME_SPORT_RUN_WINDOW &&
      run.length === MAX_SAME_SPORT_RUN &&
      run.every((item) => item.event.sport.id === sportId)
    ) {
      const other = bestIndex((item) => item.event.sport.id !== sportId);
      if (other >= 0) index = other;
    }
    const [next] = remaining.splice(index, 1);
    picked.push(next);
    perSport.set(
      next.event.sport.id,
      (perSport.get(next.event.sport.id) ?? 0) + 1,
    );
  }
  return picked;
}

/**
 * Подборка для участника с интересами (шаги 1–4 в 04): фильтры, оценка,
 * порог `S ≥ 20`, сортировка, разнообразие и `limit`. Без точки не
 * начисляет расстояние; возраст и режим радиуса берёт из явного запроса.
 */
export function rankEvents<E extends RecEvent>(
  user: RecUser,
  events: readonly E[],
  point: GeoPoint | null,
  now: Date,
  limit?: number | null,
  eligibility: RecommendationEligibility = {},
): RankedEvent<E>[] {
  const multipliers = feedbackMultipliers(user, now);
  const ranked: RankedEvent<E>[] = [];
  for (const event of events) {
    if (!passesHardFilters(user, event, point, now, multipliers, eligibility))
      continue;
    const { score, components } = scoreEvent(
      user,
      event,
      point,
      now,
      multipliers,
    );
    if (score < SCORE_THRESHOLD) continue;
    ranked.push({
      event,
      score: Math.round(score),
      rawScore: score,
      reasons: selectReasons(components),
    });
  }
  return diversify(ranked.sort(compareRanked), normalizeLimit(limit));
}

function guest(radiusKm: number): RecUser {
  return {
    userId: null,
    interests: [],
    preferredTimeRanges: [],
    radiusKm,
    feedback: [],
    participations: [],
    bannedEventIds: [],
  };
}

/**
 * Холодный старт — гость или участник без интересов: `S₀` из 04, те же
 * жёсткие фильтры (кроме «чужого вида»), без порога показа. Если передан
 * участник, учитываются его записи, блокировки и отказы. Применяет те же
 * проверки возраста и радиуса; без точки не начисляет баллы за расстояние.
 */
export function coldStartRank<E extends RecEvent>(
  events: readonly E[],
  point: GeoPoint | null,
  radiusKm: number,
  now: Date,
  limit?: number | null,
  user?: RecUser,
  eligibility: RecommendationEligibility = {},
): RankedEvent<E>[] {
  const viewer: RecUser = user
    ? { ...user, interests: [], radiusKm }
    : guest(radiusKm);
  const multipliers = feedbackMultipliers(viewer, now);
  const passed = events.filter((event) =>
    passesHardFilters(viewer, event, point, now, multipliers, eligibility),
  );
  const maxParticipants = passed.reduce(
    (max, event) => Math.max(max, event.participantsCount),
    0,
  );
  const radius = radiusKm * multipliers.radiusShare;

  const ranked = passed.map((event): RankedEvent<E> => {
    const hoursUntil = Math.max(
      0,
      (event.startsAt.getTime() - now.getTime()) / HOUR_MS,
    );
    const distance = eventDistanceKm(event, point);
    const distanceF =
      point === null
        ? 0
        : event.locationType === "online"
          ? ONLINE_DISTANCE_FACTOR
          : distance === null
            ? 0
            : distanceFactor(distance, radius);
    const popularity =
      maxParticipants === 0
        ? 0
        : Math.log(1 + event.participantsCount) / Math.log(1 + maxParticipants);
    const adapted = matchesSpecialGroup(viewer, event);
    const score = Math.min(
      MAX_SCORE,
      (event.beginnerFriendly ? COLD_START_WEIGHTS.beginner : 0) +
        COLD_START_WEIGHTS.soon *
          2 ** (-hoursUntil / COLD_START_SOON_HALF_LIFE_HOURS) +
        COLD_START_WEIGHTS.distance * distanceF +
        COLD_START_WEIGHTS.popular * popularity +
        (adapted ? SPECIAL_GROUP_BONUS : 0),
    );

    const reasons: Reason[] = [];
    if (event.beginnerFriendly)
      reasons.push({ code: "beginner", text: "Подходит новичкам" });
    if (hoursUntil <= COLD_START_SOON_HOURS)
      reasons.push({ code: "soon", text: "Скоро" });
    if (event.participantsCount >= COLD_START_POPULAR_MIN)
      reasons.push({ code: "popular", text: "Популярно" });

    if (adapted && event.specialGroup)
      reasons.push({
        code: "special_group",
        text: `Подходит для: ${event.specialGroup.name}`,
      });

    return { event, score: Math.round(score), rawScore: score, reasons };
  });
  return diversify(ranked.sort(compareRanked), normalizeLimit(limit));
}
