import {
  BooleanField,
  EnumField,
  NestedField,
  StringField,
} from "../../common/dto-fields";
import { SportTemplateInputDto } from "./sport-template.dto";
import { ActivityFormat } from "../../events/activity-format";

/** Изменяет название и подсказку формата без изменения существующих мероприятий. */
export class UpdateSportDto {
  @BooleanField({ optional: true })
  isPopular?: boolean;

  @NestedField(() => SportTemplateInputDto, { optional: true })
  template?: SportTemplateInputDto;
  @StringField({ optional: true, minLength: 2, maxLength: 60, trim: true })
  name?: string;

  @EnumField({
    optional: true,
    enum: ActivityFormat,
    enumName: "ActivityFormat",
  })
  defaultFormat?: ActivityFormat;
}
