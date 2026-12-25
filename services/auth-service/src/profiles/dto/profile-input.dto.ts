import {
  BooleanField,
  EnumField,
  IntField,
  IntArrayField,
  NestedArrayField,
  StringArrayField,
} from "../../common/dto-fields";
import {
  MAX_ROLE_CODE_LENGTH,
  MAX_ROLE_CODES,
  MAX_SEARCH_RADIUS_KM,
  MIN_SEARCH_RADIUS_KM,
  SkillLevel,
} from "../profile-enums";
import { MAX_TIME_RANGES } from "../weekly-time-ranges";
import { WeeklyTimeRangeDto } from "./weekly-time-range.dto";

/**
 * Частичное изменение профиля: меняются только переданные поля.
 * `preferredTimeRanges` заменяет удобное время целиком; сервер сортирует и
 * склеивает пересекающиеся и соседние диапазоны.
 */
export class UpdateProfileDto {
  @IntArrayField({
    optional: true,
    minimum: 1,
    maxItems: 100,
    uniqueItems: true,
  })
  preferredSpecialGroupIds?: number[];

  @BooleanField({ optional: true })
  isPublic?: boolean;
  @IntField({
    optional: true,
    minimum: MIN_SEARCH_RADIUS_KM,
    maximum: MAX_SEARCH_RADIUS_KM,
  })
  searchRadiusKm?: number;

  @NestedArrayField(() => WeeklyTimeRangeDto, {
    optional: true,
    maxItems: MAX_TIME_RANGES,
  })
  preferredTimeRanges?: WeeklyTimeRangeDto[];

  @BooleanField({ optional: true })
  onboardingCompleted?: boolean;

  @BooleanField({ optional: true })
  eventReminder24hEnabled?: boolean;

  @BooleanField({ optional: true })
  eventReminder1hEnabled?: boolean;
}

/**
 * Интерес к виду спорта. Отсутствующее поле сохраняет текущее значение,
 * `level: null` стирает уровень.
 */
export class UpsertSportInterestDto {
  @EnumField({
    optional: true,
    nullable: true,
    enum: SkillLevel,
    enumName: "SkillLevel",
  })
  level?: SkillLevel | null;

  @StringArrayField({
    optional: true,
    minLength: 1,
    maxLength: MAX_ROLE_CODE_LENGTH,
    maxItems: MAX_ROLE_CODES,
    uniqueItems: true,
    trim: true,
  })
  roleCodes?: string[];
}
