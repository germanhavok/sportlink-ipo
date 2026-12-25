import { ApiProperty } from "@nestjs/swagger";
import { StringField, IntField, BooleanField } from "../common/dto-fields";
export class SpecialGroupDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "string" }) name!: string;
  @ApiProperty({ type: "string" }) description!: string;
  @ApiProperty({ type: "integer" }) sortOrder!: number;
  @ApiProperty({ type: "boolean" }) isArchived!: boolean;
}
export class CreateSpecialGroupDto {
  @StringField({ trim: true, minLength: 1, maxLength: 120 }) name!: string;
  @StringField({ optional: true, trim: true, maxLength: 500 })
  description?: string;
  @IntField({ optional: true, minimum: 0, maximum: 100000 }) sortOrder?: number;
}
export class UpdateSpecialGroupDto {
  @StringField({ optional: true, trim: true, minLength: 1, maxLength: 120 })
  name?: string;
  @StringField({ optional: true, trim: true, maxLength: 500 })
  description?: string;
  @IntField({ optional: true, minimum: 0, maximum: 100000 }) sortOrder?: number;
  @BooleanField({ optional: true }) isArchived?: boolean;
}
