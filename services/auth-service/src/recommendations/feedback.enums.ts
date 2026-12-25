/**
 * Тип отзыва о мероприятии (`event_feedback.type`).
 */
export enum FeedbackType {
  NotInterested = "not_interested",
  Liked = "liked",
  Disliked = "disliked",
}

/**
 * Причина «Не подходит» (`event_feedback.reason`).
 */
export enum FeedbackReason {
  TooFar = "too_far",
  BadTime = "bad_time",
  WrongLevel = "wrong_level",
  NotMySport = "not_my_sport",
  Other = "other",
}
