import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  BooleanField,
  IntArrayField,
  LimitQueryField,
  PageQueryField,
} from "../common/dto-fields";
import { NotificationType } from "./notification.entity";

export class NotificationsQueryDto {
  @Transform(({ value }) =>
    value === "true" ? true : value === "false" ? false : value,
  )
  @BooleanField({ optional: true })
  unreadOnly?: boolean;

  @PageQueryField()
  page?: number;

  @LimitQueryField()
  limit?: number;
}

export class MarkNotificationsReadDto {
  @IntArrayField({
    optional: true,
    minimum: 1,
    maxItems: 100,
    uniqueItems: true,
  })
  ids?: number[];
}

export class NotificationDto {
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ enum: NotificationType, enumName: "NotificationType" })
  type!: NotificationType;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  body!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Относительный путь сайта",
  })
  link!: string | null;

  @ApiProperty({ type: "object", nullable: true, additionalProperties: true })
  payload!: Record<string, unknown> | null;

  @ApiProperty({ type: String, format: "date-time", nullable: true })
  readAt!: string | null;

  @ApiProperty({ type: String, format: "date-time" })
  createdAt!: string;
}

export class NotificationListDto {
  @ApiProperty({ type: [NotificationDto] })
  items!: NotificationDto[];

  @ApiProperty({ type: "integer" })
  total!: number;

  @ApiProperty({ type: "integer" })
  page!: number;

  @ApiProperty({ type: "integer" })
  limit!: number;
}

export class UnreadNotificationsCountDto {
  @ApiProperty({ type: "integer" })
  count!: number;
}
