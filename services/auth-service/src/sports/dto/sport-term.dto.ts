import { ApiProperty } from "@nestjs/swagger";
import { IntArrayField, IntField, StringField } from "../../common/dto-fields";
import { SportTerm } from "../sport-term.entity";

/** Публичное представление термина. */
export class SportTermDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "integer" }) sportId!: number;
  @ApiProperty({ type: "string" }) name!: string;
  @ApiProperty({ type: "string" }) text!: string;
  @ApiProperty({ type: "integer" }) sortOrder!: number;

  static fromEntity(term: SportTerm): SportTermDto {
    return {
      id: term.id,
      sportId: term.sportId,
      name: term.name,
      text: term.text,
      sortOrder: term.sortOrder,
    };
  }
}

/** Поля создания термина. */
export class CreateSportTermDto {
  @StringField({ minLength: 1, maxLength: 120, trim: true }) name!: string;
  @StringField({ minLength: 1, maxLength: 4000, trim: true }) text!: string;
  @IntField({ optional: true, minimum: 0 }) sortOrder?: number;
}

/** Поля редактирования термина. */
export class UpdateSportTermDto {
  @StringField({ optional: true, minLength: 1, maxLength: 120, trim: true })
  name?: string;
  @StringField({ optional: true, minLength: 1, maxLength: 4000, trim: true })
  text?: string;
  @IntField({ optional: true, minimum: 0 }) sortOrder?: number;
}

/** Полная перестановка терминов одного вида. */
export class OrderSportTermsDto {
  @IntArrayField({ minimum: 1, maxItems: 500, uniqueItems: true })
  termIds!: number[];
}
