import { Transform } from "class-transformer";
import { IsISO8601 } from "class-validator";
import {
  BooleanField,
  NumberField,
  EnumField,
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../../common/dto-fields";
import { ActivityFormat, RegistrationMode } from "../activity-format";
import { SkillLevel } from "../../profiles/profile-enums";
import { EventSort } from "../events.types";
import { EventScope, LocationType } from "../events.types";

const timestamp = {
  regex:
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/,
  message: "ожидается дата ISO 8601 с часовым поясом",
};

/** Фильтрует публичную выдачу без возможности запросить непубличное состояние или автора. */
export class ListEventsQueryDto {
  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  specialGroupId?: number;
  @EnumField({ optional: true, enum: SkillLevel, enumName: "SkillLevel" })
  level?: SkillLevel;
  @Transform(({ value }) =>
    value === "true" ? true : value === "false" ? false : value,
  )
  @BooleanField({ optional: true })
  beginnerFriendly?: boolean;
  @Transform(({ value }) =>
    value === "true" ? true : value === "false" ? false : value,
  )
  @BooleanField({ optional: true })
  hasSpots?: boolean;
  @StringField({ optional: true, maxLength: 80 })
  near?: string;
  @Transform(({ value }) =>
    typeof value === "string" && value.trim() ? Number(value) : value,
  )
  @NumberField({ optional: true, minimum: 0.01, maximum: 20040 })
  radiusKm?: number;
  @EnumField({ optional: true, enum: EventSort, enumName: "EventSort" })
  sort?: EventSort;
  @EnumField({ optional: true, enum: LocationType, enumName: "LocationType" })
  locationType?: LocationType;
  @EnumField({ optional: true, enum: EventScope, enumName: "EventScope" })
  scope?: EventScope;
  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  organizationId?: number;
  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  organizerUserId?: number;
  @StringField({ optional: true, maxLength: 200, trim: true })
  search?: string;

  @IntField({ optional: true, minimum: 1, fromQuery: true })
  sportId?: number;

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

  @StringField({ optional: true, maxLength: 40, pattern: timestamp })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  from?: string;

  @StringField({ optional: true, maxLength: 40, pattern: timestamp })
  @IsISO8601({ strict: true }, { message: "некорректная дата" })
  to?: string;

  @PageQueryField()
  page?: number;

  @LimitQueryField()
  limit?: number;
}

/** Ограничивает приватное чтение текущим пользователем и необязательным ID события. */
export class OwnEventsQueryDto extends ListEventsQueryDto {
  @IntField({ optional: true, minimum: 1 })
  id?: number;
}
