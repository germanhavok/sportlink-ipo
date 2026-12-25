import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth } from "../auth/auth.decorators";
import { UserRole } from "../users/user-role.enum";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { SpecialGroupsService } from "./special-groups.service";
import {
  CreateSpecialGroupDto,
  UpdateSpecialGroupDto,
  SpecialGroupDto,
} from "./special-group.dto";
@ApiTags("special-groups")
@Controller("api/v1/special-groups")
export class SpecialGroupsController {
  constructor(private readonly service: SpecialGroupsService) {}
  @Get()
  @ApiOperation({
    operationId: "listSpecialGroups",
    summary: "Доступные специальные группы",
  })
  @ApiOkResponse({ type: SpecialGroupDto, isArray: true })
  list() {
    return this.service.list();
  }
}
@ApiTags("admin-special-groups")
@Auth(UserRole.Admin)
@Controller("api/v1/admin/special-groups")
export class AdminSpecialGroupsController {
  constructor(private readonly service: SpecialGroupsService) {}
  @Get()
  @ApiOperation({
    operationId: "listAdminSpecialGroups",
    summary: "Все специальные группы",
  })
  @ApiOkResponse({ type: SpecialGroupDto, isArray: true })
  @ApiErrors([401, 403])
  list() {
    return this.service.list(true);
  }
  @Post()
  @ApiOperation({
    operationId: "createSpecialGroup",
    summary: "Создать специальную группу",
  })
  @ApiCreatedResponse({ type: SpecialGroupDto })
  @ApiErrors([400, 401, 403, 409])
  create(@Body() dto: CreateSpecialGroupDto) {
    return this.service.create(dto);
  }
  @Patch(":id")
  @ApiOperation({
    operationId: "updateSpecialGroup",
    summary: "Изменить или архивировать группу",
  })
  @ApiOkResponse({ type: SpecialGroupDto })
  @ApiErrors([400, 401, 403, 404, 409])
  update(
    @Param("id", new ParseIdPipe("Специальная группа не найдена")) id: number,
    @Body() dto: UpdateSpecialGroupDto,
  ) {
    return this.service.update(id, dto);
  }
}
