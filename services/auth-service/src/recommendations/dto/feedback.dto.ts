import { ApiProperty, ApiSchema } from "@nestjs/swagger";
import { EnumField } from "../../common/dto-fields";
import { EventFeedback } from "../event-feedback.entity";
import { FeedbackReason, FeedbackType } from "../feedback.enums";

/**
 * «Не подходит» (`not_interested`, причина обязательна) или оценка
 * прошедшего мероприятия (`liked` / `disliked`, без причины).
 */
@ApiSchema({ description: "Для not_interested причина обязательна" })
export class CreateFeedbackDto {
  @EnumField({ enum: FeedbackType, enumName: "FeedbackType" })
  type!: FeedbackType;

  @EnumField({
    optional: true,
    enum: FeedbackReason,
    enumName: "FeedbackReason",
  })
  reason?: FeedbackReason;
}

export class EventFeedbackDto {
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "integer" })
  eventId!: number;

  @ApiProperty({ enum: FeedbackType, enumName: "FeedbackType" })
  type!: FeedbackType;

  @ApiProperty({
    enum: FeedbackReason,
    enumName: "FeedbackReason",
    nullable: true,
  })
  reason!: FeedbackReason | null;

  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;

  static fromEntity(feedback: EventFeedback): EventFeedbackDto {
    return {
      id: feedback.id,
      eventId: feedback.eventId,
      type: feedback.type,
      reason: feedback.reason,
      createdAt: feedback.createdAt.toISOString(),
    };
  }
}
