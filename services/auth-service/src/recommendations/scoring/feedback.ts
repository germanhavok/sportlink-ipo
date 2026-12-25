import { FeedbackReason, FeedbackType } from "../feedback.enums";
import {
  DISLIKED_MULTIPLIER,
  FEEDBACK_HALF_LIFE_DAYS,
  FEEDBACK_SATURATION,
  FEEDBACK_WINDOW_DAYS,
  LIKED_MULTIPLIER,
  TOO_FAR_BASE,
  TOO_FAR_MIN_SHARE,
} from "./scoring.constants";
import { FeedbackMultipliers, RecFeedback, RecUser } from "./scoring.types";
import { timeCategory } from "./weekly-time";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Свежесть одного отказа: `2^(−возраст_дней / 21)`; вне окна 90 дней — 0. */
export function feedbackWeight(createdAt: Date, now: Date): number {
  const ageDays = Math.max(0, (now.getTime() - createdAt.getTime()) / DAY_MS);
  if (ageDays > FEEDBACK_WINDOW_DAYS) return 0;
  return 2 ** (-ageDays / FEEDBACK_HALF_LIFE_DAYS);
}

/** `m = max(0, 1 − (E / 1,7)²)`. */
export function saturationMultiplier(freshness: number): number {
  return Math.max(0, 1 - (freshness / FEEDBACK_SATURATION) ** 2);
}

function freshnessBy<K>(
  items: readonly RecFeedback[],
  now: Date,
  key: (item: RecFeedback) => K,
): Map<K, number> {
  const result = new Map<K, number>();
  for (const item of items) {
    const k = key(item);
    result.set(k, (result.get(k) ?? 0) + feedbackWeight(item.createdAt, now));
  }
  return result;
}

/**
 * Множители отказов «Не подходит» (шаг 3 в 04) и оценок после мероприятия.
 * Причина `other` на оценку не влияет — мероприятие скрывает жёсткий фильтр.
 */
export function feedbackMultipliers(
  user: Pick<RecUser, "feedback">,
  now: Date,
): FeedbackMultipliers {
  const refusals = user.feedback.filter(
    (item) => item.type === FeedbackType.NotInterested,
  );
  const withReason = (reason: FeedbackReason) =>
    refusals.filter((item) => item.reason === reason);

  const bySport = freshnessBy(
    withReason(FeedbackReason.NotMySport),
    now,
    (item) => item.sportId,
  );
  const byTime = freshnessBy(withReason(FeedbackReason.BadTime), now, (item) =>
    timeCategory(item.startsAt),
  );
  const total = (items: readonly RecFeedback[]) =>
    items.reduce((sum, item) => sum + feedbackWeight(item.createdAt, now), 0);
  const levelFreshness = total(withReason(FeedbackReason.WrongLevel));
  const tooFarFreshness = total(withReason(FeedbackReason.TooFar));

  const liked = user.feedback.filter(
    (item) => item.type === FeedbackType.Liked,
  );
  const disliked = user.feedback.filter(
    (item) => item.type === FeedbackType.Disliked,
  );
  const matches = (
    items: readonly RecFeedback[],
    event: { sport: { id: number }; organizerUserId: number },
  ) =>
    items.some(
      (item) =>
        item.sportId === event.sport.id ||
        (item.organizerUserId != null &&
          item.organizerUserId === event.organizerUserId),
    );

  return {
    sport: (sportId) => saturationMultiplier(bySport.get(sportId) ?? 0),
    level: saturationMultiplier(levelFreshness),
    time: (startsAt) =>
      saturationMultiplier(byTime.get(timeCategory(startsAt)) ?? 0),
    radiusShare: Math.max(TOO_FAR_MIN_SHARE, TOO_FAR_BASE ** tooFarFreshness),
    rating: (event) =>
      (matches(liked, event) ? LIKED_MULTIPLIER : 1) *
      (matches(disliked, event) ? DISLIKED_MULTIPLIER : 1),
  };
}
