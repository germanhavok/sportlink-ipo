import { StringField } from "../../common/dto-fields";

/**
 * Тело отказа в допуске организации.
 */
export class RejectOrganizationDto {
  @StringField({
    minLength: 5,
    maxLength: 1000,
    trim: true,
    example: "Не указаны контакты и описание деятельности",
  })
  reason!: string;
}
