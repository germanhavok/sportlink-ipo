import { ApiProperty } from "@nestjs/swagger";
import { ActivityFormat } from "../../events/activity-format";
import { Sport } from "../sport.entity";
import { SportTemplate } from "../sport-template";
import { normalizeCatalogTemplate } from "../normalize-catalog-template";
import { SportTemplateDto } from "./sport-template.dto";

/**
 * Вид спорта в ответах API.
 */
export class SportDto {
  @ApiProperty({ type: SportTemplateDto })
  template!: SportTemplateDto;
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "string", example: "Шахматы" })
  name!: string;

  @ApiProperty({
    type: "boolean",
    deprecated: true,
    description:
      "Устарело: признак начального наполнения; для справочника используйте isAdminDefined",
  })
  isSystem!: boolean;

  @ApiProperty({ type: "boolean", description: "Популярный вид спорта" })
  isPopular!: boolean;

  @ApiProperty({
    type: "boolean",
    description: "Вид из официального справочника",
  })
  isAdminDefined!: boolean;

  @ApiProperty({ enum: ActivityFormat, enumName: "ActivityFormat" })
  defaultFormat!: ActivityFormat;

  @ApiProperty({ type: "integer", minimum: 1 })
  version!: number;

  /** Отдаёт пустые настройки своего варианта или совместимый с публикацией шаблон каталога. */
  static fromEntity(sport: Sport): SportDto {
    return {
      id: sport.id,
      name: sport.name,
      isSystem: sport.isSystem,
      isAdminDefined: sport.isAdminDefined,
      isPopular: sport.isAdminDefined && Boolean(sport.isPopular),
      defaultFormat: sport.defaultFormat,
      version: sport.version,
      template: sport.isAdminDefined
        ? normalizeCatalogTemplate(sport.defaultFormat, {
            ...new SportTemplate(),
            ...sport.template,
          })
        : {
            ...new SportTemplate(),
            beginnerFriendly: null,
            allowLateJoin: null,
            locationType: null,
          },
    };
  }
}
