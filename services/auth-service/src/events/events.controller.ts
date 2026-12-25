import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from "../auth/authenticated-user";
import { OptionalAccessTokenGuard } from "../auth/guards/optional-access-token.guard";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { etag, parseResourceVersion } from "../common/resource-version";
import { ACTIVITY_FORMATS } from "./activity-format";
import {
  CancelEventDto,
  CreateEventDto,
  DuplicateEventDto,
  DuplicateEventSeriesDto,
  UpdateEventDto,
} from "./dto/event-input.dto";
import { ListEventsQueryDto, OwnEventsQueryDto } from "./dto/event-query.dto";
import { ActivityFormatDto, EventDto, EventPageDto } from "./dto/event.dto";
import { EventsService } from "./events.service";
import { EventDetailsDto } from "../participations/dto/participation.dto";

interface VersionResponse {
  setHeader(name: string, value: string): void;
}
const versionHeader = {
  name: "If-Match",
  required: true,
  schema: { type: "string", example: '"1"' },
};
const responseHeaders = { ETag: { schema: { type: "string" } } };

/** Предоставляет публикацию, чтение, изменение и окончательную отмену встреч. */
@ApiTags("events")
@Controller("api/v1")
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get("activity-formats")
  @ApiOperation({
    operationId: "listActivityFormats",
    summary: "Форматы участия",
  })
  @ApiOkResponse({ type: ActivityFormatDto, isArray: true })
  formats(): ActivityFormatDto[] {
    return ACTIVITY_FORMATS;
  }

  @Get("events")
  @ApiOperation({
    operationId: "listEvents",
    summary: "Поиск опубликованных мероприятий",
  })
  @ApiOkResponse({ type: EventPageDto })
  @ApiErrors([400])
  list(@Query() dto: ListEventsQueryDto) {
    return this.events.list(dto);
  }

  @Get("events/:id")
  @UseGuards(OptionalAccessTokenGuard)
  @ApiOperation({
    operationId: "getEvent",
    summary: "Карточка мероприятия",
    security: [{ "access-token": [] }, {}],
  })
  @ApiOkResponse({ type: EventDetailsDto, headers: responseHeaders })
  @ApiErrors([401, 404])
  async card(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: VersionResponse,
  ) {
    const event = await this.events.publicCard(id, request.user);
    response.setHeader("ETag", etag(event.version));
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("Vary", "Authorization");
    return event;
  }

  @Post("events/query-own")
  @Auth()
  @HttpCode(200)
  @ApiOperation({
    operationId: "queryOwnEvents",
    summary: "Все свои мероприятия",
  })
  @ApiOkResponse({ type: EventPageDto })
  @ApiErrors([400, 401])
  own(@Body() dto: OwnEventsQueryDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.events.list(dto, actor.id);
  }

  @Post("events")
  @Auth()
  @ApiOperation({
    operationId: "createEvent",
    summary: "Опубликовать бесплатную встречу",
  })
  @ApiCreatedResponse({ type: EventDto, headers: responseHeaders })
  @ApiErrors([400, 401, 403, 409])
  async create(
    @Body() dto: CreateEventDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: VersionResponse,
  ) {
    const event = await this.events.create(dto, actor);
    response.setHeader("ETag", etag(event.version));
    return event;
  }

  /** Публикует повтор встречи только от имени её автора. */
  @Post("events/:id/duplicate")
  @Auth()
  @ApiOperation({
    operationId: "duplicateEvent",
    summary: "Повторить мероприятие",
  })
  @ApiCreatedResponse({ type: EventDto, headers: responseHeaders })
  @ApiErrors([400, 401, 403, 404, 409])
  async duplicate(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: DuplicateEventDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: VersionResponse,
  ) {
    const event = await this.events.duplicate(id, actor, dto);
    response.setHeader("ETag", etag(event.version));
    return event;
  }

  /** Публикует пакет копий атомарно; повтор запроса возвращает уже созданные мероприятия. */
  @Post("events/:id/duplicate-series")
  @Auth()
  @ApiOperation({
    operationId: "duplicateEventSeries",
    summary: "Повторить мероприятие на несколько дат",
  })
  @ApiCreatedResponse({ type: EventDto, isArray: true })
  @ApiErrors([400, 401, 403, 404, 409])
  duplicateSeries(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: DuplicateEventSeriesDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventDto[]> {
    return this.events.duplicateSeries(id, actor, dto);
  }

  @Patch("events/:id")
  @Auth()
  @ApiHeader(versionHeader)
  @ApiOperation({
    operationId: "updateEvent",
    summary: "Изменить мероприятие до начала",
  })
  @ApiOkResponse({ type: EventDto, headers: responseHeaders })
  @ApiErrors([400, 401, 403, 404, 409, 412, 428])
  async update(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Headers("if-match") version: string | undefined,
    @Body() dto: UpdateEventDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: VersionResponse,
  ) {
    const event = await this.events.update(
      id,
      actor,
      parseResourceVersion(version),
      dto,
    );
    response.setHeader("ETag", etag(event.version));
    return event;
  }

  @Post("events/:id/cancel")
  @Auth()
  @HttpCode(200)
  @ApiHeader(versionHeader)
  @ApiOperation({
    operationId: "cancelEvent",
    summary: "Отменить мероприятие окончательно",
  })
  @ApiOkResponse({ type: EventDto, headers: responseHeaders })
  @ApiErrors([400, 401, 403, 404, 409, 412, 428])
  async cancel(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Headers("if-match") version: string | undefined,
    @Body() dto: CancelEventDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: VersionResponse,
  ) {
    const event = await this.events.cancel(
      id,
      actor,
      parseResourceVersion(version),
      dto,
    );
    response.setHeader("ETag", etag(event.version));
    return event;
  }
}
