import { ArrayMinSize, IsISO8601, IsUUID, Matches } from "class-validator";
import {
  NestedArrayField,
  StringArrayField,
  BooleanField,
  EnumField,
  IntField,
  NumberField,
  StringField,
} from "../../common/dto-fields";
import { ActivityFormat, RegistrationMode } from "../activity-format";
import { LocationType } from "../events.types";

import { SkillLevel } from "../../profiles/profile-enums";
import { SportRoleDto } from "../../sports/dto/sport-template.dto";

const timestampPattern = {
  regex:
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/,
  message: "ожидается дата ISO 8601 с часовым поясом",
};

function eventFields(partial: boolean) {
  class EventFields {
    @IntField({ optional: true, nullable: true, minimum: 1 })
    specialGroupId?: number | null;
    @EnumField({
      optional: true,
      nullable: true,
      enum: SkillLevel,
      enumName: "SkillLevel",
    })
    levelMin?: SkillLevel | null;
    @EnumField({
      optional: true,
      nullable: true,
      enum: SkillLevel,
      enumName: "SkillLevel",
    })
    levelMax?: SkillLevel | null;
    @BooleanField({ optional: true }) beginnerFriendly?: boolean;
    @BooleanField({ optional: true }) waitlistEnabled?: boolean;
    @StringArrayField({
      optional: true,
      minLength: 1,
      maxLength: 60,
      maxItems: 20,
      trim: true,
    })
    equipment?: string[];
    @NestedArrayField(() => SportRoleDto, { optional: true, maxItems: 10 })
    roles?: SportRoleDto[];
    @StringField({ optional: true, nullable: true, trim: true, maxLength: 300 })
    applicationQuestion?: string | null;
    @StringField({ optional: true, nullable: true, trim: true, maxLength: 300 })
    prizes?: string | null;
    @IntField({ optional: true, nullable: true, minimum: 1, maximum: 20 })
    teamCount?: number | null;
    @IntField({ optional: true, nullable: true, minimum: 1, maximum: 100 })
    teamSize?: number | null;
    @IntField({ optional: true, minimum: 1 })
    sportId?: number;
    @StringField({ optional: true, trim: true, minLength: 1, maxLength: 100 })
    customSportName?: string;
    @StringField({
      optional: partial,
      trim: true,
      minLength: 1,
      maxLength: 160,
    })
    title?: string;
    @StringField({
      optional: partial,
      trim: true,
      minLength: 1,
      maxLength: 10000,
    })
    description?: string;
    @EnumField({
      optional: true,
      enum: ActivityFormat,
      enumName: "ActivityFormat",
    })
    format?: ActivityFormat;
    @EnumField({
      optional: true,
      enum: RegistrationMode,
      enumName: "RegistrationMode",
    })
    registrationMode?: RegistrationMode;
    @StringField({
      optional: partial,
      maxLength: 40,
      pattern: timestampPattern,
    })
    @IsISO8601({ strict: true }, { message: "некорректная дата" })
    startsAt?: string;
    @StringField({
      optional: true,
      nullable: true,
      maxLength: 40,
      pattern: timestampPattern,
    })
    @IsISO8601({ strict: true }, { message: "некорректная дата" })
    endsAt?: string | null;
    @EnumField({ optional: true, enum: LocationType, enumName: "LocationType" })
    locationType?: LocationType;
    @StringField({ optional: true, trim: true, minLength: 1, maxLength: 500 })
    location?: string;
    @NumberField({ optional: true, nullable: true, minimum: -90, maximum: 90 })
    latitude?: number | null;
    @NumberField({
      optional: true,
      nullable: true,
      minimum: -180,
      maximum: 180,
    })
    longitude?: number | null;
    @StringField({
      optional: true,
      nullable: true,
      trim: true,
      minLength: 1,
      maxLength: 100,
    })
    onlinePlatform?: string | null;
    @StringField({
      optional: true,
      nullable: true,
      trim: true,
      maxLength: 2000,
    })
    privateInfo?: string | null;
    @BooleanField({ optional: true })
    allowLateJoin?: boolean;
    @StringField({ optional: true, trim: true, maxLength: 5000 })
    conditions?: string;
    @IntField({ optional: true, nullable: true, minimum: 1 })
    minParticipants?: number | null;
    @IntField({ optional: true, nullable: true, minimum: 1 })
    maxParticipants?: number | null;
    @StringField({
      optional: true,
      nullable: true,
      trim: true,
      minLength: 1,
      maxLength: 200,
    })
    skillLevel?: string | null;
    @StringField({
      optional: true,
      nullable: true,
      trim: true,
      minLength: 1,
      maxLength: 200,
    })
    hostName?: string | null;
    @IntField({ optional: true, nullable: true, minimum: 0, maximum: 120 })
    minAge?: number | null;
    @IntField({ optional: true, nullable: true, minimum: 0, maximum: 120 })
    maxAge?: number | null;
  }
  return EventFields;
}

/** Принимает опубликованное мероприятие, выбирая спорт по ID или своему названию. */
export class CreateEventDto extends eventFields(false) {}
/** Принимает только изменяемые поля; итоговое состояние проверяется после слияния. */
export class UpdateEventDto extends eventFields(true) {}
/** Задаёт новое время повторённой встречи; отсутствие конца сохраняет исходную длительность. */
export class DuplicateEventDto {
  @StringField({ maxLength: 40, pattern: timestampPattern })
  @IsISO8601({ strict: true })
  startsAt!: string;
  @StringField({
    optional: true,
    nullable: true,
    maxLength: 40,
    pattern: timestampPattern,
  })
  @IsISO8601({ strict: true })
  endsAt?: string | null;
}

/** Принимает до 12 новых дат и постоянный ключ для безопасного повтора запроса. */
export class DuplicateEventSeriesDto {
  @StringField({ maxLength: 36 })
  @IsUUID("4")
  requestId!: string;

  @StringArrayField({
    minLength: 20,
    maxLength: 40,
    maxItems: 12,
    uniqueItems: true,
  })
  @ArrayMinSize(1)
  @Matches(timestampPattern.regex, {
    each: true,
    message: timestampPattern.message,
  })
  @IsISO8601({ strict: true }, { each: true })
  startsAt!: string[];
}
/** Принимает необязательную причину окончательной отмены. */
export class CancelEventDto {
  @StringField({ optional: true, trim: true, maxLength: 500 })
  reason?: string;
}
