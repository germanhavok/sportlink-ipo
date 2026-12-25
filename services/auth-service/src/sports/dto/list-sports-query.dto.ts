import { StringField } from "../../common/dto-fields";

/**
 * Параметры `GET /sports`.
 */
export class ListSportsQueryDto {
  @StringField({
    optional: true,
    maxLength: 60,
    description: "Подстрока названия",
  })
  search?: string;
}
