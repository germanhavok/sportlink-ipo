import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { EnumField, IntField, NumberField } from "../../common/dto-fields";
import { EventDto } from "../../events/dto/event.dto";
import { DEFAULT_LIMIT } from "../scoring/scoring.constants";

/** Код причины рекомендации; `organizer` зарезервирован для подбора кандидатов (E3). */
export enum RecommendationReasonCode {
  Sport = "sport",
  Level = "level",
  Beginner = "beginner",
  Role = "role",
  Distance = "distance",
  Online = "online",
  Time = "time",
  SpecialGroup = "special_group",
  Spots = "spots",
  Verified = "verified",
  Soon = "soon",
  Popular = "popular",
  Organizer = "organizer",
}

const toNumber = ({ value }: { value: unknown }) =>
  typeof value === "string" && value.trim() ? Number(value) : value;

/** Режим радиуса: предпочтение влияет на оценку, строгий режим ограничивает выдачу. */
export enum RecommendationRadiusMode {
  Preferred = "preferred",
  Strict = "strict",
}

/** Непроверенные условия участия и выход за предпочтительный радиус. */
export enum RecommendationEligibilityWarning {
  AgeUnchecked = "AGE_UNCHECKED",
  DistanceUnchecked = "DISTANCE_UNCHECKED",
  OutsidePreferredRadius = "OUTSIDE_PREFERRED_RADIUS",
}

/**
 * Точка поиска и размер подборки. Точку передают вместе (`lat` и `lng`);
 * без неё расстояние не проверяется и не влияет на оценку. Возраст
 * проверяется только при передаче `age`. Без `radiusMode` сохраняется
 * прежнее ограничение 2 × радиус; strict требует точку поиска.
 * `limit` больше 50 не ошибка: отдаётся 50.
 */
export class ListRecommendationsQueryDto {
  @Transform(toNumber)
  @NumberField({ optional: true, minimum: -90, maximum: 90 })
  lat?: number;

  @Transform(toNumber)
  @NumberField({ optional: true, minimum: -180, maximum: 180 })
  lng?: number;

  @IntField({ optional: true, fromQuery: true, minimum: 17, maximum: 100 })
  age?: number;

  @EnumField({
    optional: true,
    enum: RecommendationRadiusMode,
    enumName: "RecommendationRadiusMode",
  })
  radiusMode?: RecommendationRadiusMode;

  @IntField({
    optional: true,
    fromQuery: true,
    minimum: 1,
    default: DEFAULT_LIMIT,
  })
  limit?: number;
}

/** Почему мероприятие подходит: «Нужен вратарь — вы вратарь». */
export class RecommendationReasonDto {
  @ApiProperty({
    enum: RecommendationReasonCode,
    enumName: "RecommendationReasonCode",
  })
  code!: RecommendationReasonCode;

  @ApiProperty({ type: "string", example: "Нужен вратарь — вы вратарь" })
  text!: string;
}

/** Мероприятие подборки с оценкой 0–100 и до трёх причин. */
export class RecommendationDto {
  @ApiProperty({ type: () => EventDto })
  event!: EventDto;

  @ApiProperty({ type: "integer", minimum: 0, maximum: 100 })
  score!: number;

  @ApiProperty({ type: () => RecommendationReasonDto, isArray: true })
  reasons!: RecommendationReasonDto[];

  @ApiProperty({
    enum: RecommendationEligibilityWarning,
    enumName: "RecommendationEligibilityWarning",
    isArray: true,
    required: false,
  })
  eligibilityWarnings?: RecommendationEligibilityWarning[];
}
