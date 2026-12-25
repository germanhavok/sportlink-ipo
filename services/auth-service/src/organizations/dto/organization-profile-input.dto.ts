import {
  IntArrayField,
  StringArrayField,
  StringField,
} from "../../common/dto-fields";

/**
 * Профиль организации при регистрации аккаунта. Виды спорта задаются
 * через `sportIds` и/или `newSportNames`; в сумме нужно от 1 до 20 видов.
 */
export class OrganizationProfileInputDto {
  @StringField({
    minLength: 2,
    maxLength: 150,
    trim: true,
    example: "Шахматный клуб «Ладья»",
  })
  name!: string;

  @StringField({ minLength: 10, maxLength: 2000, trim: true })
  description!: string;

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

  @StringField({ optional: true, maxLength: 100, trim: true })
  city?: string;

  @StringField({ optional: true, maxLength: 254, format: "email", trim: true })
  contactEmail?: string;

  @StringField({ optional: true, maxLength: 32, trim: true })
  contactPhone?: string;

  @StringField({ optional: true, maxLength: 300, format: "uri", trim: true })
  website?: string;
}
