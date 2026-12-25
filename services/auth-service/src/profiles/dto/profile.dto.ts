import { ApiProperty } from "@nestjs/swagger";
/** Краткое имя спорта в интересах, без настроек мероприятия. */
class SportBriefDto {
  @ApiProperty({ type: "integer" })
  id!: number;
  @ApiProperty({ type: "string" })
  name!: string;
}
import { ProfileStep, SkillLevel } from "../profile-enums";
import { WeeklyTimeRangeDto } from "./weekly-time-range.dto";

/** Интерес участника к официальному виду спорта. */
export class SportInterestDto {
  @ApiProperty({ type: () => SportBriefDto })
  sport!: SportBriefDto;

  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  level!: SkillLevel | null;

  @ApiProperty({ type: "string", isArray: true })
  roleCodes!: string[];
}

/**
 * Профиль участника для подбора. Если участник ещё ничего не заполнял,
 * возвращаются значения по умолчанию.
 */
export class ProfileDto {
  /** Настройка доступна только владельцу через /me/profile. */
  @ApiProperty({
    type: "integer",
    isArray: true,
    maxItems: 100,
    uniqueItems: true,
    minimum: 1,
  })
  preferredSpecialGroupIds!: number[];

  @ApiProperty({ type: "boolean" })
  isPublic!: boolean;
  /** Радиус поиска; пока не выбран явно — 10 км. */
  @ApiProperty({ type: "integer" })
  searchRadiusKm!: number;

  /** Удобное время в каноническом виде: по возрастанию, без пересечений. */
  @ApiProperty({ type: () => WeeklyTimeRangeDto, isArray: true })
  preferredTimeRanges!: WeeklyTimeRangeDto[];

  @ApiProperty({ type: "boolean" })
  onboardingCompleted!: boolean;

  @ApiProperty({ type: "boolean", default: true })
  eventReminder24hEnabled!: boolean;

  @ApiProperty({ type: "boolean", default: true })
  eventReminder1hEnabled!: boolean;

  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  onboardingCompletedAt!: string | null;

  @ApiProperty({ type: () => SportInterestDto, isArray: true })
  interests!: SportInterestDto[];

  /** Незаполненные шаги в порядке, в котором их стоит спросить. */
  @ApiProperty({ enum: ProfileStep, enumName: "ProfileStep", isArray: true })
  missingSteps!: ProfileStep[];

  @ApiProperty({ type: "integer", enum: [0, 25, 50, 75, 100] })
  completeness!: number;
}
