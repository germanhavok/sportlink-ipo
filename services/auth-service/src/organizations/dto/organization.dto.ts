import { ApiProperty } from "@nestjs/swagger";
import { SportDto } from "../../sports/dto/sport.dto";
import { UserSummaryDto } from "../../users/dto/user-summary.dto";
import { OrganizationStatus } from "../organization-status.enum";
import { Organization } from "../organization.entity";

function sortedSports(organization: Organization): SportDto[] {
  return [...(organization.sports ?? [])]
    .sort(
      (a, b) =>
        Number(b.isSystem) - Number(a.isSystem) ||
        a.name.localeCompare(b.name, "ru") ||
        a.id - b.id,
    )
    .map((sport) => SportDto.fromEntity(sport));
}

/**
 * Публичная карточка одобренной организации — без статуса допуска и
 * сведений модерации.
 */
export class PublicOrganizationDto {
  @ApiProperty({
    type: "integer",
    description: "Идентификатор автора для постов и подписки",
  })
  authorUserId!: number;
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "string" })
  name!: string;

  @ApiProperty({ type: "string" })
  description!: string;

  @ApiProperty({ type: () => SportDto, isArray: true })
  sports!: SportDto[];

  @ApiProperty({ type: "string", nullable: true })
  city!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  contactEmail!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  contactPhone!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  website!: string | null;

  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;

  static fromEntity(organization: Organization): PublicOrganizationDto {
    return {
      authorUserId: organization.accountId,
      id: organization.id,
      name: organization.name,
      description: organization.description,
      sports: sortedSports(organization),
      city: organization.city,
      contactEmail: organization.contactEmail,
      contactPhone: organization.contactPhone,
      website: organization.website,
      createdAt: organization.createdAt.toISOString(),
    };
  }
}

/**
 * Профиль организации для её владельца: со статусом допуска и причиной
 * отказа.
 */
export class OrganizationDto {
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "string" })
  name!: string;

  @ApiProperty({ type: "string" })
  description!: string;

  @ApiProperty({ type: () => SportDto, isArray: true })
  sports!: SportDto[];

  @ApiProperty({ type: "string", nullable: true })
  city!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  contactEmail!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  contactPhone!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  website!: string | null;

  @ApiProperty({ enum: OrganizationStatus, enumName: "OrganizationStatus" })
  status!: OrganizationStatus;

  @ApiProperty({ type: "string", nullable: true })
  rejectionReason!: string | null;

  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  reviewedAt!: string | null;

  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;

  @ApiProperty({ type: "string", format: "date-time" })
  updatedAt!: string;

  static fromEntity(organization: Organization): OrganizationDto {
    return {
      id: organization.id,
      name: organization.name,
      description: organization.description,
      sports: sortedSports(organization),
      city: organization.city,
      contactEmail: organization.contactEmail,
      contactPhone: organization.contactPhone,
      website: organization.website,
      status: organization.status,
      rejectionReason: organization.rejectionReason,
      reviewedAt: organization.reviewedAt
        ? organization.reviewedAt.toISOString()
        : null,
      createdAt: organization.createdAt.toISOString(),
      updatedAt: organization.updatedAt.toISOString(),
    };
  }
}

/**
 * Профиль организации для администратора: дополнительно аккаунт владельца
 * и администратор, принявший последнее решение.
 */
export class AdminOrganizationDto extends OrganizationDto {
  @ApiProperty({ type: () => UserSummaryDto })
  account!: UserSummaryDto;

  @ApiProperty({ type: () => UserSummaryDto, nullable: true })
  reviewedBy!: UserSummaryDto | null;

  static fromEntity(organization: Organization): AdminOrganizationDto {
    return {
      ...OrganizationDto.fromEntity(organization),
      account: UserSummaryDto.fromEntity(organization.account),
      reviewedBy: organization.reviewedBy
        ? UserSummaryDto.fromEntity(organization.reviewedBy)
        : null,
    };
  }
}
