import { ApiProperty } from "@nestjs/swagger";
import {
  EnumField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../../common/dto-fields";
import { UserRole } from "../user-role.enum";
import { UserSummaryDto } from "./user-summary.dto";

/**
 * Параметры `GET /admin/users`.
 */
export class AdminListUsersQueryDto {
  @StringField({ optional: true, maxLength: 100 })
  search?: string;

  @EnumField({ optional: true, enum: UserRole, enumName: "UserRole" })
  role?: UserRole;

  @PageQueryField()
  page?: number;

  @LimitQueryField()
  limit?: number;
}

/**
 * Страница списка пользователей платформы.
 */
export class AdminUserListDto {
  @ApiProperty({ type: () => UserSummaryDto, isArray: true })
  items!: UserSummaryDto[];

  @ApiProperty({ type: "integer" })
  total!: number;

  @ApiProperty({ type: "integer" })
  page!: number;

  @ApiProperty({ type: "integer" })
  limit!: number;
}
