import { StringField } from "../../common/dto-fields";
/** Поисковая строка для подсказок официального справочника. */
export class SuggestSportsQueryDto {
  @StringField({
    optional: true,
    maxLength: 60,
    description: "Название вида спорта",
  })
  q?: string;
}
