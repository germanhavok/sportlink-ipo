import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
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
  CreateSportTermDto,
  OrderSportTermsDto,
  SportTermDto,
  UpdateSportTermDto,
} from "./dto/sport-term.dto";
import { SportTermsService } from "./sport-terms.service";

/** Публичное чтение терминологии. */
@ApiTags("sports")
@Controller("api/v1/sports/:sportId/terms")
export class SportTermsController {
  constructor(private readonly terms: SportTermsService) {}
  @Get()
  @ApiOperation({
    operationId: "listSportTerms",
    summary: "Терминология вида спорта",
  })
  @ApiOkResponse({ type: SportTermDto, isArray: true })
  @ApiErrors([404])
  list(
    @Param("sportId", new ParseIdPipe("Вид спорта не найден")) sportId: number,
  ): Promise<SportTermDto[]> {
    return this.terms.list(sportId);
  }
}

/** Административное управление терминологией. */
@ApiTags("admin/sports")
@Auth(UserRole.Admin)
@Controller("api/v1/admin/sports/:sportId/terms")
export class AdminSportTermsController {
  constructor(private readonly terms: SportTermsService) {}
  @Get()
  @ApiOperation({
    operationId: "adminListSportTerms",
    summary: "Терминология вида спорта",
  })
  @ApiOkResponse({ type: SportTermDto, isArray: true })
  @ApiErrors([401, 403, 404])
  list(
    @Param("sportId", new ParseIdPipe("Вид спорта не найден")) sportId: number,
  ): Promise<SportTermDto[]> {
    return this.terms.list(sportId);
  }
  @Post()
  @ApiOperation({
    operationId: "adminCreateSportTerm",
    summary: "Добавить термин",
  })
  @ApiCreatedResponse({ type: SportTermDto })
  @ApiErrors([400, 401, 403, 404, 409])
  create(
    @Param("sportId", new ParseIdPipe("Вид спорта не найден")) sportId: number,
    @Body() dto: CreateSportTermDto,
  ): Promise<SportTermDto> {
    return this.terms.create(sportId, dto);
  }
  @Put("order")
  @ApiOperation({
    operationId: "adminOrderSportTerms",
    summary: "Упорядочить термины",
  })
  @ApiOkResponse({ type: SportTermDto, isArray: true })
  @ApiErrors([400, 401, 403, 404])
  order(
    @Param("sportId", new ParseIdPipe("Вид спорта не найден")) sportId: number,
    @Body() dto: OrderSportTermsDto,
  ): Promise<SportTermDto[]> {
    return this.terms.order(sportId, dto.termIds);
  }
  @Patch(":termId")
  @ApiOperation({
    operationId: "adminUpdateSportTerm",
    summary: "Изменить термин",
  })
  @ApiOkResponse({ type: SportTermDto })
  @ApiErrors([400, 401, 403, 404, 409])
  update(
    @Param("sportId", new ParseIdPipe("Вид спорта не найден")) sportId: number,
    @Param("termId", new ParseIdPipe("Термин не найден")) termId: number,
    @Body() dto: UpdateSportTermDto,
  ): Promise<SportTermDto> {
    return this.terms.update(sportId, termId, dto);
  }
  @Delete(":termId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "adminDeleteSportTerm",
    summary: "Удалить термин",
  })
  @ApiNoContentResponse()
  @ApiErrors([401, 403, 404])
  delete(
    @Param("sportId", new ParseIdPipe("Вид спорта не найден")) sportId: number,
    @Param("termId", new ParseIdPipe("Термин не найден")) termId: number,
  ): Promise<void> {
    return this.terms.delete(sportId, termId);
  }
}
