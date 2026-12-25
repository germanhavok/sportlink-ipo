import { EnumField, NestedField, StringField } from "../../common/dto-fields";
import { SportTemplateInputDto } from "./sport-template.dto";
import { ActivityFormat } from "../../events/activity-format";

/**
 * Создаёт официальный вид спорта с настройками новых мероприятий.
 */
export class CreateSportDto {
  @NestedField(() => SportTemplateInputDto, { optional: true })
  template?: SportTemplateInputDto;
  @StringField({ minLength: 2, maxLength: 60, trim: true, example: "Падел" })
  name!: string;

  @EnumField({
    enum: ActivityFormat,
    enumName: "ActivityFormat",
    optional: true,
  })
  defaultFormat?: ActivityFormat;
}
