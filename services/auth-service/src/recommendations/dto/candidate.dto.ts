import { ApiProperty } from "@nestjs/swagger";
import { IntField, StringField } from "../../common/dto-fields";
import { SkillLevel } from "../../profiles/profile-enums";
import { UserBriefDto } from "../../sports/dto/admin-custom-sport.dto";
import { DEFAULT_LIMIT, MAX_LIMIT } from "../scoring/scoring.constants";
import { RecommendationReasonDto } from "./recommendation.dto";

/**
 * Кого ищем: роль (`roleCode`) и/или команда (`teamId`); без них — все
 * недостающие роли мероприятия.
 */
export class ListCandidatesQueryDto {
  @StringField({ optional: true, minLength: 1, maxLength: 40 })
  roleCode?: string;

  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  teamId?: number;

  @IntField({
    optional: true,
    fromQuery: true,
    minimum: 1,
    maximum: MAX_LIMIT,
    default: DEFAULT_LIMIT,
  })
  limit?: number;
}

/** Подходящий человек: имя, уровень и роли по виду спорта, баллы и причины. Логин не раскрывается. */
export class CandidateDto {
  @ApiProperty({ type: () => UserBriefDto })
  user!: UserBriefDto;

  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  level!: SkillLevel | null;

  @ApiProperty({ type: "string", isArray: true })
  roleCodes!: string[];

  @ApiProperty({ type: "integer", minimum: 0, maximum: 100 })
  score!: number;

  @ApiProperty({ type: () => RecommendationReasonDto, isArray: true })
  reasons!: RecommendationReasonDto[];
}
