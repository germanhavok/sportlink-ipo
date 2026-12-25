import { ApiProperty } from "@nestjs/swagger";
import { UserRole } from "../user-role.enum";
import { User } from "../user.entity";

/**
 * Краткие сведения об аккаунте для админских списков и карточек.
 */
export class UserSummaryDto {
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "string" })
  login!: string;

  @ApiProperty({ type: "string" })
  name!: string;

  @ApiProperty({ enum: UserRole, enumName: "UserRole" })
  role!: UserRole;

  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;

  static fromEntity(user: User): UserSummaryDto {
    return {
      id: user.id,
      login: user.login,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
