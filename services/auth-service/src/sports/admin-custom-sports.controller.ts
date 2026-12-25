import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth } from "../auth/auth.decorators";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { UserRole } from "../users/user-role.enum";
import {
  AdminCustomSportListDto,
  AdminCustomSportsQueryDto,
  ConvertCustomSportDto,
  LinkCustomSportDto,
} from "./dto/admin-custom-sport.dto";
import { SportDto } from "./dto/sport.dto";
import { SportsService } from "./sports.service";

/** Управляет очередью пользовательских вариантов только от имени администратора. */
@ApiTags("admin/custom-sports")
@Auth(UserRole.Admin)
@Controller("api/v1/admin/custom-sports")
export class AdminCustomSportsController {
  constructor(private readonly sports: SportsService) {}

  /** Возвращает предложения с автором и счётчиками использования. */
  @Get()
  @ApiOperation({
    operationId: "adminListCustomSports",
    summary: "Предложенные виды спорта",
  })
  @ApiOkResponse({ type: AdminCustomSportListDto })
  @ApiErrors([400, 401, 403])
  list(
    @Query() query: AdminCustomSportsQueryDto,
  ): Promise<AdminCustomSportListDto> {
    return this.sports.listCustomForAdmin(query);
  }

  /** Сохраняет идентификатор варианта при добавлении в официальный справочник. */
  @Post(":id/convert")
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminConvertCustomSport",
    summary: "Создать официальный вид из варианта",
  })
  @ApiOkResponse({ type: SportDto })
  @ApiErrors([400, 401, 403, 404, 409])
  convert(
    @Param("id", new ParseIdPipe("Вид спорта не найден")) id: number,
    @Body() dto: ConvertCustomSportDto,
  ): Promise<SportDto> {
    return this.sports.convertCustom(id, dto);
  }

  /** Объединяет связи варианта с выбранным официальным видом без уведомлений. */
  @Post(":id/link")
  @HttpCode(204)
  @ApiOperation({
    operationId: "adminLinkCustomSport",
    summary: "Привязать вариант к виду спорта",
  })
  @ApiNoContentResponse()
  @ApiErrors([400, 401, 403, 404])
  link(
    @Param("id", new ParseIdPipe("Вид спорта не найден")) id: number,
    @Body() dto: LinkCustomSportDto,
  ): Promise<void> {
    return this.sports.linkCustom(id, dto.sportId);
  }
}
