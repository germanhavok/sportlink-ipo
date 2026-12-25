import { ApiProperty } from "@nestjs/swagger";
import { IsISO8601 } from "class-validator";
import {
  EnumField,
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../../common/dto-fields";
import { EventStatus } from "../../events/activity-format";
import { EventDateOrder } from "../../events/events.types";
import {
  EventDto,
  EventOrganizerDto,
  EventOrganizationDto,
} from "../../events/dto/event.dto";
import { OrganizationStatus } from "../../organizations/organization-status.enum";

const moderationTimestamp = {
  regex:
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/,
  message: "ожидается дата ISO 8601 с часовым поясом",
};

/** Ограничивает административный список датами встречи и модерации, задаёт порядок по дате начала. */
export class AdminListEventsQueryDto {
  @EnumField({ optional: true, enum: EventStatus, enumName: "EventStatus" })
  status?: EventStatus;
  @StringField({ optional: true, maxLength: 200, trim: true })
  search?: string;
  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  sportId?: number;
  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  organizerUserId?: number;
  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  organizationId?: number;

  @EnumField({
    optional: true,
    enum: EventDateOrder,
    enumName: "EventDateOrder",
  })
  dateOrder?: EventDateOrder;

  @StringField({
    optional: true,
    maxLength: 40,
    pattern: moderationTimestamp,
    description:
      "Дата начала мероприятия, включительно (ISO 8601 с часовым поясом)",
  })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  from?: string;

  @StringField({
    optional: true,
    maxLength: 40,
    pattern: moderationTimestamp,
    description:
      "Дата начала мероприятия, не включая границу (ISO 8601 с часовым поясом)",
  })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  to?: string;

  @StringField({
    optional: true,
    maxLength: 40,
    pattern: moderationTimestamp,
    description:
      "Время последней модерации, включительно (ISO 8601 с часовым поясом)",
  })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  moderatedFrom?: string;

  @StringField({
    optional: true,
    maxLength: 40,
    pattern: moderationTimestamp,
    description:
      "Время последней модерации, не включая границу (ISO 8601 с часовым поясом)",
  })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  moderatedTo?: string;
  @PageQueryField()
  page?: number;
  @LimitQueryField()
  limit?: number;
}

export class ModerateEventDto {
  @StringField({ minLength: 5, maxLength: 1000, trim: true })
  reason!: string;
}

export class AdminEventOrganizerDto extends EventOrganizerDto {
  @ApiProperty({ type: "string" })
  login!: string;
}

export class AdminEventOrganizationDto extends EventOrganizationDto {
  @ApiProperty({ enum: OrganizationStatus, enumName: "OrganizationStatus" })
  status!: OrganizationStatus;
}

export class AdminEventDto extends EventDto {
  @ApiProperty({ type: AdminEventOrganizerDto })
  declare organizer: AdminEventOrganizerDto;
  @ApiProperty({ type: AdminEventOrganizationDto, nullable: true })
  declare organization: AdminEventOrganizationDto | null;
  @ApiProperty({ type: "integer" })
  commentsCount!: number;
  @ApiProperty({ type: EventOrganizerDto, nullable: true })
  moderatedBy!: EventOrganizerDto | null;
}

export class AdminEventListDto {
  @ApiProperty({ type: AdminEventDto, isArray: true })
  items!: AdminEventDto[];
  @ApiProperty({ type: "integer" })
  total!: number;
  @ApiProperty({ type: "integer" })
  page!: number;
  @ApiProperty({ type: "integer" })
  limit!: number;
}
