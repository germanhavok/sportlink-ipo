import {
  IntArrayField,
  StringArrayField,
  StringField,
} from "../../common/dto-fields";

/**
 * Частичное изменение профиля организации. Отсутствующее поле не меняется,
 * `null` в контактах очищает значение. `sportIds` заменяет набор видов
 * спорта, `newSportNames` добавляет виды к нему.
 */
export class UpdateOrganizationDto {
  @StringField({ optional: true, minLength: 2, maxLength: 150, trim: true })
  name?: string;

  @StringField({ optional: true, minLength: 10, maxLength: 2000, trim: true })
  description?: string;

  @IntArrayField({
    optional: true,
    minimum: 1,
    maxItems: 20,
    uniqueItems: true,
  })
  sportIds?: number[];

  @StringArrayField({
    optional: true,
    minLength: 2,
    maxLength: 60,
    maxItems: 5,
    trim: true,
  })
  newSportNames?: string[];

  @StringField({ optional: true, nullable: true, maxLength: 100, trim: true })
  city?: string | null;

  @StringField({
    optional: true,
    nullable: true,
    maxLength: 254,
    format: "email",
    trim: true,
  })
  contactEmail?: string | null;

  @StringField({ optional: true, nullable: true, maxLength: 32, trim: true })
  contactPhone?: string | null;

  @StringField({
    optional: true,
    nullable: true,
    maxLength: 300,
    format: "uri",
    trim: true,
  })
  website?: string | null;
}
