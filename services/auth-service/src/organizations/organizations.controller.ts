import { Body, Controller, Get, Param, Patch, Query } from "@nestjs/common";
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
import { UserRole } from "../users/user-role.enum";
import { PublicOrganizationListDto } from "./dto/organization-list.dto";
import { ListPublicOrganizationsQueryDto } from "./dto/organization-queries.dto";
import { OrganizationDto, PublicOrganizationDto } from "./dto/organization.dto";
import { UpdateOrganizationDto } from "./dto/update-organization.dto";
import {
  ORGANIZATION_NOT_FOUND_MESSAGE,
  OrganizationsService,
} from "./organizations.service";

/**
 * Публичный каталог одобренных организаций и профиль своей организации.
 * Маршруты `me` объявлены раньше `:id`, чтобы не перехватывались им.
 */
@ApiTags("organizations")
@Controller("api/v1/organizations")
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get()
  @ApiOperation({
    operationId: "listPublicOrganizations",
    summary: "Публичный список одобренных организаций",
  })
  @ApiOkResponse({ description: "Список", type: PublicOrganizationListDto })
  @ApiErrors([400])
  listPublicOrganizations(
    @Query() query: ListPublicOrganizationsQueryDto,
  ): Promise<PublicOrganizationListDto> {
    return this.organizationsService.listPublic(query);
  }

  @Get("me")
  @Auth(UserRole.Organization)
  @ApiOperation({
    operationId: "getMyOrganization",
    summary: "Профиль своей организации со статусом допуска",
  })
  @ApiOkResponse({ description: "Профиль", type: OrganizationDto })
  @ApiErrors([401, 403])
  getMyOrganization(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrganizationDto> {
    return this.organizationsService.getMine(user.id);
  }

  @Patch("me")
  @Auth(UserRole.Organization)
  @ApiOperation({
    operationId: "updateMyOrganization",
    summary:
      "Изменить профиль организации (из rejected — повторная подача в pending)",
  })
  @ApiOkResponse({ description: "Профиль", type: OrganizationDto })
  @ApiErrors([400, 401, 403])
  updateMyOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateOrganizationDto,
  ): Promise<OrganizationDto> {
    return this.organizationsService.updateMine(user.id, dto);
  }

  @Get(":id")
  @ApiOperation({
    operationId: "getPublicOrganization",
    summary: "Публичная страница одобренной организации",
  })
  @ApiParam({ name: "id", type: "integer" })
  @ApiOkResponse({ description: "Организация", type: PublicOrganizationDto })
  @ApiErrors([404])
  getPublicOrganization(
    @Param("id", new ParseIdPipe(ORGANIZATION_NOT_FOUND_MESSAGE)) id: number,
  ): Promise<PublicOrganizationDto> {
    return this.organizationsService.getPublic(id);
  }
}
