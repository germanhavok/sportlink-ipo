import { UserRole } from "../users/user-role.enum";
import { SuggestSportsQueryDto } from "./dto/suggest-sports-query.dto";
import {
  Body,
  Controller,
  Get,
  Delete,
  Patch,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { StatusSettableResponse } from "../common/http-response";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { etag, parseResourceVersion } from "../common/resource-version";
import { UpdateSportDto } from "./dto/update-sport.dto";
import { CreateSportDto } from "./dto/create-sport.dto";
import { ListSportsQueryDto } from "./dto/list-sports-query.dto";
import { SportDto } from "./dto/sport.dto";
import { SportsService } from "./sports.service";

/**
 * Справочник видов спорта.
 */
@ApiTags("sports")
@Controller("api/v1/sports")
export class SportsController {
  constructor(private readonly sportsService: SportsService) {}

  @Get()
  @ApiOperation({
    operationId: "listSports",
    summary: "Справочник видов спорта",
  })
  @ApiOkResponse({ description: "Виды спорта", type: SportDto, isArray: true })
  listSports(@Query() query: ListSportsQueryDto): Promise<SportDto[]> {
    return this.sportsService.list(query.search);
  }

  /** Возвращает похожие официальные названия до обработки маршрута с идентификатором. */
  @Get("suggest")
  @ApiOperation({
    operationId: "suggestSports",
    summary: "Похожие виды спорта",
  })
  @ApiOkResponse({ type: SportDto, isArray: true })
  @ApiErrors([400])
  suggestSports(@Query() query: SuggestSportsQueryDto): Promise<SportDto[]> {
    return this.sportsService.suggest(query.q ?? "");
  }

  @Post()
  @Auth(UserRole.Admin)
  @ApiOperation({
    operationId: "createSport",
    summary:
      "Добавить официальный вид спорта (идемпотентно по нормализованному названию)",
  })
  @ApiOkResponse({ description: "Уже существовал", type: SportDto })
  @ApiCreatedResponse({ description: "Создан", type: SportDto })
  @ApiErrors([400, 401, 403, 409])
  async createSport(
    @Body() dto: CreateSportDto,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true })
    response: StatusSettableResponse & {
      setHeader(name: string, value: string): void;
    },
  ): Promise<SportDto> {
    const { sport, created } = await this.sportsService.create(
      dto.name,
      user.id,
      dto.defaultFormat,
      dto.template,
    );
    response.setHeader("ETag", etag(sport.version));
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return sport;
  }

  /** Читает отдельное направление публично и возвращает версию для изменений. */
  @Get(":id")
  @ApiOperation({ operationId: "getSport", summary: "Карточка вида спорта" })
  @ApiOkResponse({ type: SportDto })
  @ApiErrors([404])
  async getSport(
    @Param("id", new ParseIdPipe("Вид спорта не найден")) id: number,
    @Res({ passthrough: true })
    response: { setHeader(name: string, value: string): void },
  ): Promise<SportDto> {
    const sport = await this.sportsService.findById(id);
    response.setHeader("ETag", etag(sport.version));
    return sport;
  }

  /** Меняет название, формат и шаблон только при актуальной версии. */
  @Patch(":id")
  @Auth(UserRole.Admin)
  @ApiOperation({ operationId: "updateSport", summary: "Изменить вид спорта" })
  @ApiHeader({
    name: "If-Match",
    required: true,
    schema: { type: "string", example: '\"1\"' },
  })
  @ApiOkResponse({ type: SportDto })
  @ApiErrors([400, 401, 403, 404, 409, 412, 428])
  async updateSport(
    @Param("id", new ParseIdPipe("Вид спорта не найден")) id: number,
    @Headers("if-match") version: string | undefined,
    @Body() dto: UpdateSportDto,
    @Res({ passthrough: true })
    response: { setHeader(name: string, value: string): void },
  ): Promise<SportDto> {
    const sport = await this.sportsService.update(
      id,
      parseResourceVersion(version),
      dto,
    );
    response.setHeader("ETag", etag(sport.version));
    return sport;
  }

  /** Удаляет только неиспользуемое направление, сохраняя интересы организаций. */
  @Delete(":id")
  @Auth(UserRole.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "deleteSport",
    summary: "Удалить неиспользуемый вид спорта",
  })
  @ApiHeader({
    name: "If-Match",
    required: true,
    schema: { type: "string", example: '\"1\"' },
  })
  @ApiNoContentResponse({ description: "Удалён" })
  @ApiErrors([400, 401, 403, 404, 409, 412, 428])
  deleteSport(
    @Param("id", new ParseIdPipe("Вид спорта не найден")) id: number,
    @Headers("if-match") version: string | undefined,
  ): Promise<void> {
    return this.sportsService.delete(id, parseResourceVersion(version));
  }
}
