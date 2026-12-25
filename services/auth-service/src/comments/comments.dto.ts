import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../common/dto-fields";
import { CommentStatus } from "./event-comment.entity";

/** Проверяет текст вопроса или ответа и идентификатор корневого сообщения. */
export class CreateEventCommentDto {
  @StringField({ minLength: 1, maxLength: 2000, trim: true }) body!: string;
  @IntField({ optional: true, minimum: 1 }) parentId?: number;
}
/** Проверяет обязательную причину скрытия сообщения модератором. */
export class HideCommentDto {
  @StringField({ minLength: 5, maxLength: 500, trim: true }) reason!: string;
}
/** Ограничивает размер страницы обсуждения. */
export class CommentsQueryDto {
  @PageQueryField() page?: number;
  @LimitQueryField() limit?: number;
}
/** Раскрывает только публичное имя автора, без логина и роли аккаунта. */
export class CommentAuthorDto {
  @ApiProperty() id!: number;
  @ApiProperty() name!: string;
}
/** Представляет сообщение с признаком организатора и безопасным текстом после модерации. */
export class EventCommentDto {
  @ApiProperty() id!: number;
  @ApiProperty() eventId!: number;
  @ApiProperty({ nullable: true, type: Number }) parentId!: number | null;
  @ApiProperty({ type: CommentAuthorDto }) author!: CommentAuthorDto;
  @ApiProperty() isOrganizer!: boolean;
  @ApiProperty({ nullable: true, type: String }) body!: string | null;
  @ApiProperty({ enum: CommentStatus, enumName: "CommentStatus" })
  status!: CommentStatus;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: "Причина скрытия, только для администратора",
  })
  hiddenReason?: string | null;
  @ApiProperty({ format: "date-time" }) createdAt!: string;
}
/** Возвращает страницу обсуждения с общим количеством сообщений, включая скрытые. */
export class EventCommentPageDto {
  @ApiProperty({ type: EventCommentDto, isArray: true })
  items!: EventCommentDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}
