import { ApiProperty } from "@nestjs/swagger";
/** Представляет свой вариант в фильтре мероприятий. */
export class CustomSportDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty() name!: string;
  @ApiProperty({ type: "integer", minimum: 0 }) eventsCount!: number;
}
