import { EventFeedback } from "./event-feedback.entity";
import { FeedbackReason, FeedbackType } from "./feedback.enums";
import { RecFeedback } from "./scoring/scoring.types";

export interface NewFeedback {
  userId: number;
  eventId: number;
  type: FeedbackType;
  reason: FeedbackReason | null;
  createdAt: Date;
}

/**
 * Отзывы участников о мероприятиях. Отзыв одного типа на пару
 * участник–мероприятие единственный: повтор заменяет причину и время.
 */
export interface FeedbackRepository {
  /** Загружает последние оценки выбранных мероприятий без ограничения по давности. */
  listRatings(
    userId: number,
    eventIds: number[],
  ): Promise<Map<number, FeedbackType.Liked | FeedbackType.Disliked>>;
  /**
   * Сохраняет отзыв (upsert по участнику, мероприятию и типу) и в той же
   * транзакции удаляет отзывы типов `replaces` — например, «Понравилось»
   * снимает «Не понравилось».
   */
  save(
    data: NewFeedback,
    replaces?: readonly FeedbackType[],
  ): Promise<EventFeedback>;
  /**
   * Отзывы участника не старше `since` вместе с видом спорта, началом и
   * организатором мероприятия — одним запросом, для подсчёта рекомендаций.
   */
  listForScoring(userId: number, since: Date): Promise<RecFeedback[]>;
}

export const FEEDBACK_REPOSITORY = Symbol("FEEDBACK_REPOSITORY");
