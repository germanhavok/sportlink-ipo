import { ApiProperty } from "@nestjs/swagger";
import {
  AdminOrganizationDto,
  PublicOrganizationDto,
} from "./organization.dto";

/**
 * Страница публичного списка организаций.
 */
export class PublicOrganizationListDto {
  @ApiProperty({ type: () => PublicOrganizationDto, isArray: true })
  items!: PublicOrganizationDto[];

  @ApiProperty({ type: "integer" })
  total!: number;

  @ApiProperty({ type: "integer" })
  page!: number;

  @ApiProperty({ type: "integer" })
  limit!: number;
}

/**
 * Страница списка организаций для модерации.
 */
export class AdminOrganizationListDto {
  @ApiProperty({ type: () => AdminOrganizationDto, isArray: true })
  items!: AdminOrganizationDto[];

  @ApiProperty({ type: "integer" })
  total!: number;

  @ApiProperty({ type: "integer" })
  page!: number;

  @ApiProperty({ type: "integer" })
  limit!: number;
}
