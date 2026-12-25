import { ApiProperty } from "@nestjs/swagger";
import {
  BooleanField,
  EnumArrayField,
  EnumField,
  IntField,
  NestedArrayField,
  StringArrayField,
  StringField,
} from "../../common/dto-fields";
import { RegistrationMode } from "../../events/activity-format";
import { SkillLevel } from "../../profiles/profile-enums";
import {
  LocationType,
  SportTemplateField,
  SportRole,
  SportTemplate,
} from "../sport-template";

/** Описывает место участника в составе и его количество по умолчанию. */
export class SportRoleDto implements SportRole {
  @StringField({
    minLength: 1,
    maxLength: 40,
    pattern: {
      regex: /^[a-z0-9_]{1,40}$/,
      message: "Код роли: латинские буквы, цифры и подчёркивание",
    },
  })
  code!: string;
  @StringField({ minLength: 1, maxLength: 60, trim: true })
  name!: string;
  @IntField({ minimum: 1, maximum: 50 })
  defaultCount!: number;
}

/** Принимает частичные настройки; null очищает скаляр, массив заменяется целиком. */
export class SportTemplateInputDto implements Partial<SportTemplate> {
  @EnumField({
    enum: RegistrationMode,
    enumName: "RegistrationMode",
    optional: true,
    nullable: true,
  })
  registrationMode?: RegistrationMode | null;
  @IntField({ optional: true, nullable: true, minimum: 1 })
  minParticipants?: number | null;
  @IntField({ optional: true, nullable: true, minimum: 1 })
  maxParticipants?: number | null;
  @IntField({ optional: true, nullable: true, minimum: 1, maximum: 20 })
  teamCount?: number | null;
  @IntField({ optional: true, nullable: true, minimum: 1, maximum: 100 })
  teamSize?: number | null;
  @EnumField({
    enum: SkillLevel,
    enumName: "SkillLevel",
    optional: true,
    nullable: true,
  })
  levelMin?: SkillLevel | null;
  @EnumField({
    enum: SkillLevel,
    enumName: "SkillLevel",
    optional: true,
    nullable: true,
  })
  levelMax?: SkillLevel | null;
  @IntField({ optional: true, nullable: true, minimum: 0, maximum: 120 })
  minAge?: number | null;
  @IntField({ optional: true, nullable: true, minimum: 0, maximum: 120 })
  maxAge?: number | null;
  @IntField({ optional: true, nullable: true, minimum: 1, maximum: 1440 })
  durationMinutes?: number | null;
  @StringField({ optional: true, nullable: true, maxLength: 5000 })
  conditions?: string | null;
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
  @BooleanField({ optional: true })
  beginnerFriendly?: boolean;
  @BooleanField({ optional: true })
  allowLateJoin?: boolean;
  @EnumField({ enum: LocationType, enumName: "LocationType", optional: true })
  locationType?: LocationType;
  @EnumArrayField({
    enum: SportTemplateField,
    enumName: "SportTemplateField",
    optional: true,
    maxItems: 11,
  })
  lockedFields?: SportTemplateField[];
}

/** Возвращает полный шаблон; у пользовательских вариантов скаляры null, массивы пусты. */
export class SportTemplateDto implements SportTemplate {
  @ApiProperty({
    enum: RegistrationMode,
    enumName: "RegistrationMode",
    nullable: true,
  })
  registrationMode!: RegistrationMode | null;
  @ApiProperty({ type: "integer", nullable: true }) minParticipants!:
    number | null;
  @ApiProperty({ type: "integer", nullable: true }) maxParticipants!:
    number | null;
  @ApiProperty({ type: "integer", nullable: true }) teamCount!: number | null;
  @ApiProperty({ type: "integer", nullable: true }) teamSize!: number | null;
  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  levelMin!: SkillLevel | null;
  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  levelMax!: SkillLevel | null;
  @ApiProperty({ type: "integer", nullable: true }) minAge!: number | null;
  @ApiProperty({ type: "integer", nullable: true }) maxAge!: number | null;
  @ApiProperty({ type: "integer", nullable: true }) durationMinutes!:
    number | null;
  @ApiProperty({ type: "string", nullable: true }) conditions!: string | null;
  @ApiProperty({ type: String, isArray: true }) equipment!: string[];
  @ApiProperty({ type: SportRoleDto, isArray: true }) roles!: SportRoleDto[];
  @ApiProperty({ type: "boolean", nullable: true }) beginnerFriendly!:
    boolean | null;
  @ApiProperty({ type: "boolean", nullable: true }) allowLateJoin!:
    boolean | null;
  @ApiProperty({ enum: LocationType, enumName: "LocationType", nullable: true })
  locationType!: LocationType | null;
  @ApiProperty({
    enum: SportTemplateField,
    enumName: "SportTemplateField",
    isArray: true,
  })
  lockedFields!: SportTemplateField[];
}
