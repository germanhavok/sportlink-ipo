import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { AdminOrganizationListDto } from "../organizations/dto/organization-list.dto";
import { AdminListOrganizationsQueryDto } from "../organizations/dto/organization-queries.dto";
import { AdminOrganizationDto } from "../organizations/dto/organization.dto";
import { RejectOrganizationDto } from "../organizations/dto/reject-organization.dto";
import {
  ORGANIZATION_NOT_FOUND_MESSAGE,
  OrganizationsService,
} from "../organizations/organizations.service";
import {
  AdminListUsersQueryDto,
  AdminUserListDto,
} from "../users/dto/admin-users.dto";
import { UserRole } from "../users/user-role.enum";
import { AdminUsersService } from "./admin-users.service";

/**
 * Админка: модерация организаций и список пользователей. Доступ только
 * для роли `admin`.
 */
@ApiTags("admin")
@Auth(UserRole.Admin)
@Controller("api/v1/admin")
export class AdminController {
  constructor(
    private readonly organizationsService: OrganizationsService,
    private readonly adminUsersService: AdminUsersService,
  ) {}

  @Get("organizations")
  @ApiOperation({
    operationId: "adminListOrganizations",
    summary: "Организации для модерации",
  })
  @ApiOkResponse({ description: "Список", type: AdminOrganizationListDto })
  @ApiErrors([400, 401, 403])
  adminListOrganizations(
    @Query() query: AdminListOrganizationsQueryDto,
  ): Promise<AdminOrganizationListDto> {
    return this.organizationsService.listForAdmin(query);
  }

  @Get("organizations/:id")
  @ApiOperation({
    operationId: "adminGetOrganization",
    summary: "Организация (для админа)",
  })
  @ApiParam({ name: "id", type: "integer" })
  @ApiOkResponse({ description: "Организация", type: AdminOrganizationDto })
  @ApiErrors([401, 403, 404])
  adminGetOrganization(
    @Param("id", new ParseIdPipe(ORGANIZATION_NOT_FOUND_MESSAGE)) id: number,
  ): Promise<AdminOrganizationDto> {
    return this.organizationsService.getForAdmin(id);
  }

  @Post("organizations/:id/approve")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: "adminApproveOrganization",
    summary: "Одобрить допуск организации",
  })
  @ApiParam({ name: "id", type: "integer" })
  @ApiOkResponse({ description: "Организация", type: AdminOrganizationDto })
  @ApiErrors([401, 403, 404, 409])
  adminApproveOrganization(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id", new ParseIdPipe(ORGANIZATION_NOT_FOUND_MESSAGE)) id: number,
  ): Promise<AdminOrganizationDto> {
    return this.organizationsService.approve(admin.id, id);
  }

  @Post("organizations/:id/reject")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: "adminRejectOrganization",
    summary: "Отклонить допуск организации с причиной",
  })
  @ApiParam({ name: "id", type: "integer" })
  @ApiOkResponse({ description: "Организация", type: AdminOrganizationDto })
  @ApiErrors([400, 401, 403, 404, 409])
  adminRejectOrganization(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id", new ParseIdPipe(ORGANIZATION_NOT_FOUND_MESSAGE)) id: number,
    @Body() dto: RejectOrganizationDto,
  ): Promise<AdminOrganizationDto> {
    return this.organizationsService.reject(admin.id, id, dto.reason);
  }

  @Get("users")
  @ApiOperation({
    operationId: "adminListUsers",
    summary: "Пользователи платформы",
  })
  @ApiOkResponse({ description: "Список", type: AdminUserListDto })
  @ApiErrors([400, 401, 403])
  adminListUsers(
    @Query() query: AdminListUsersQueryDto,
  ): Promise<AdminUserListDto> {
    return this.adminUsersService.list(query);
  }
}
