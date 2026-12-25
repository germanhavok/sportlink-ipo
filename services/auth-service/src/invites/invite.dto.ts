import { ApiProperty, PickType } from "@nestjs/swagger";
import { IsISO8601 } from "class-validator";
import { BooleanField, IntField, StringField } from "../common/dto-fields";
import {
  EventDto,
  EventTeamDto,
  EventRoleSlotDto,
} from "../events/dto/event.dto";

export enum InviteState {
  Active = "active",
  Expired = "expired",
  Exhausted = "exhausted",
  Revoked = "revoked",
}

export class CreateInviteDto {
  @StringField({ optional: true, maxLength: 100 }) label?: string;
  @IntField({ optional: true, minimum: 1 }) teamId?: number;
  @IntField({ optional: true, minimum: 1 }) roleSlotId?: number;
  @IntField({ optional: true, minimum: 1, maximum: 100, default: 1 })
  maxUses?: number;
  @StringField({
    optional: true,
    maxLength: 40,
    pattern: {
      regex:
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/,
      message: "ожидается дата ISO 8601 с часовым поясом",
    },
  })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  expiresAt?: string;
}

/** Адресное приглашение подходящего человека (E3); команда и роль — как у ссылки. */
export class CreateInvitationDto {
  @IntField({ minimum: 1 }) userId!: number;
  @IntField({ optional: true, minimum: 1 }) teamId?: number;
  @IntField({ optional: true, minimum: 1 }) roleSlotId?: number;
}

export class AcceptInviteDto {
  @BooleanField({ optional: true }) firstTime?: boolean;
  @BooleanField({ optional: true }) meetRequest?: boolean;
}

export class InviteDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "integer" }) eventId!: number;
  @ApiProperty({ type: "string" }) token!: string;
  @ApiProperty({
    type: "string",
    description: "Относительный путь сайта: /invite/<token>",
  })
  url!: string;
  @ApiProperty({ type: "string", nullable: true }) label!: string | null;
  @ApiProperty({ type: "integer", nullable: true }) teamId!: number | null;
  @ApiProperty({ type: "integer", nullable: true }) roleSlotId!: number | null;
  @ApiProperty({ type: "integer" }) maxUses!: number;
  @ApiProperty({ type: "integer" }) usedCount!: number;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  expiresAt!: string | null;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  revokedAt!: string | null;
  @ApiProperty({ enum: InviteState, enumName: "InviteState" })
  state!: InviteState;
  @ApiProperty({ type: "string", format: "date-time" }) createdAt!: string;
}

export class EventSummaryDto extends PickType(EventDto, [
  "id",
  "title",
  "status",
  "format",
  "registrationMode",
  "startsAt",
  "endsAt",
  "locationType",
  "location",
  "onlinePlatform",
  "allowLateJoin",
  "joinState",
  "sport",
  "organizer",
  "organization",
  "cancelReason",
  "moderationReason",
] as const) {}

/** Показывает команду приглашения в той же проекции, что и карточка мероприятия. */
export class TeamDto extends EventTeamDto {}

/** Показывает квоту роли приглашения без персональных данных участников. */
export class RoleSlotDto extends EventRoleSlotDto {}

export class InvitePreviewDto {
  @ApiProperty({ type: "boolean" }) valid!: boolean;
  @ApiProperty({ type: "string", nullable: true }) invalidReason!:
    string | null;
  @ApiProperty({ type: "string", nullable: true }) label!: string | null;
  @ApiProperty({ type: EventSummaryDto }) event!: EventSummaryDto;
  @ApiProperty({ type: TeamDto, nullable: true }) team!: TeamDto | null;
  @ApiProperty({ type: RoleSlotDto, nullable: true })
  roleSlot!: RoleSlotDto | null;
}
