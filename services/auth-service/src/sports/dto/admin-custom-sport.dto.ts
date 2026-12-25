import { ApiProperty } from "@nestjs/swagger";
import {
  EnumField,
  IntField,
  LimitQueryField,
  NestedField,
  PageQueryField,
  StringField,
} from "../../common/dto-fields";
import { ActivityFormat } from "../../events/activity-format";
import { SportTemplateInputDto } from "./sport-template.dto";

/** Показывает автора варианта без приватных данных аккаунта. */
export class UserBriefDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "string" }) name!: string;
}
/** Возвращает вариант и количество всех связанных мероприятий и организаций. */
export class AdminCustomSportDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "string" }) name!: string;
  @ApiProperty({ type: "string" }) normalizedName!: string;
  @ApiProperty({ type: UserBriefDto, nullable: true })
  createdBy!: UserBriefDto | null;
  @ApiProperty({ type: "integer" }) eventsCount!: number;
  @ApiProperty({ type: "integer" }) organizationsCount!: number;
  @ApiProperty({ type: "string", format: "date-time" }) createdAt!: string;
}
/** Страница очереди с общим количеством и параметрами пагинации. */
export class AdminCustomSportListDto {
  @ApiProperty({ type: AdminCustomSportDto, isArray: true })
  items!: AdminCustomSportDto[];
  @ApiProperty({ type: "integer" }) total!: number;
  @ApiProperty({ type: "integer" }) page!: number;
  @ApiProperty({ type: "integer" }) limit!: number;
}
/** Ограничивает размер очереди и принимает нормализуемую строку поиска. */
export class AdminCustomSportsQueryDto {
  @StringField({ optional: true, maxLength: 100, trim: true }) search?: string;
  @PageQueryField() page?: number;
  @LimitQueryField() limit?: number;
}
/** Превращает вариант в официальный вид с необязательным переименованием. */
export class ConvertCustomSportDto {
  @StringField({ optional: true, minLength: 2, maxLength: 60, trim: true })
  name?: string;
  @EnumField({ enum: ActivityFormat, enumName: "ActivityFormat" })
  defaultFormat!: ActivityFormat;
  @NestedField(() => SportTemplateInputDto, { optional: true })
  template?: SportTemplateInputDto;
}
/** Указывает официальный вид, который заменит пользовательский вариант. */
export class LinkCustomSportDto {
  @IntField({ minimum: 1 }) sportId!: number;
}
