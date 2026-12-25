import { StringArrayField, StringField } from "../../common/dto-fields";

/** Принимает название и объявление новой команды; капитана определяет авторизация. */
export class CreateEventTeamDto {
  @StringField({ optional: true, trim: true, minLength: 1, maxLength: 60 })
  name?: string;
  @StringArrayField({
    optional: true,
    trim: true,
    minLength: 1,
    maxLength: 40,
    maxItems: 10,
    uniqueItems: true,
  })
  lookingFor?: string[];
}

/** Ограничивает правки капитана названием и списком нужных ролей. */
export class UpdateEventTeamDto extends CreateEventTeamDto {}
