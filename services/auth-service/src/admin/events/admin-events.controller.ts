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
  Res,
} from "@nestjs/common";
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../../auth/auth.decorators";
import { AuthenticatedUser } from "../../auth/authenticated-user";
import { ApiErrors } from "../../common/api-responses";
import { ParseIdPipe } from "../../common/parse-id.pipe";
import { etag, parseResourceVersion } from "../../common/resource-version";
import { UpdateEventDto } from "../../events/dto/event-input.dto";
import { EventStatus } from "../../events/activity-format";
import { UserRole } from "../../users/user-role.enum";
import {
  AdminEventDto,
  AdminEventListDto,
  AdminListEventsQueryDto,
  ModerateEventDto,
} from "./admin-event.dto";
import { AdminEventsService } from "./admin-events.service";

interface VersionResponse {
  setHeader(name: string, value: string): void;
}
const headers = { ETag: { schema: { type: "string" } } };

/** Открывает административный поиск и решения по публикации только роли admin. */
@ApiTags("admin")
@Auth(UserRole.Admin)
@Controller("api/v1/admin/events")
export class AdminEventsController {
  constructor(private readonly events: AdminEventsService) {}

  @Get()
  @ApiOperation({
    operationId: "adminListEvents",
    summary: "Все мероприятия для модерации",
  })
  @ApiOkResponse({ type: AdminEventListDto })
  @ApiErrors([400, 401, 403])
  list(@Query() query: AdminListEventsQueryDto): Promise<AdminEventListDto> {
    return this.events.list(query);
  }

  @Get(":id")
  @ApiOperation({
    operationId: "adminGetEvent",
    summary: "Карточка мероприятия для модерации",
  })
  @ApiOkResponse({ type: AdminEventDto, headers })
  @ApiErrors([401, 403, 404])
  async get(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Res({ passthrough: true }) response: VersionResponse,
  ): Promise<AdminEventDto> {
    const event = await this.events.get(id);
    response.setHeader("ETag", etag(event.version));
    response.setHeader("Cache-Control", "private, no-store");
    return event;
  }

  /** Редактирует чужую встречу по актуальной версии, сохраняя ограничения автора. */
  @Patch(":id")
  @ApiOperation({
    operationId: "adminUpdateEvent",
    summary: "Изменить мероприятие как модератор",
  })
  @ApiHeader({
    name: "If-Match",
    required: true,
    schema: { type: "string", example: '"1"' },
  })
  @ApiOkResponse({ type: AdminEventDto, headers })
  @ApiErrors([400, 401, 403, 404, 409, 412, 428])
  async update(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Headers("if-match") version: string | undefined,
    @Body() dto: UpdateEventDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) response: VersionResponse,
  ): Promise<AdminEventDto> {
    const event = await this.events.update(
      id,
      actor,
      parseResourceVersion(version),
      dto,
    );
    response.setHeader("ETag", etag(event.version));
    response.setHeader("Cache-Control", "private, no-store");
    return event;
  }

  @Post(":id/unpublish")
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminUnpublishEvent",
    summary: "Снять мероприятие с публикации с причиной",
  })
  @ApiOkResponse({ type: AdminEventDto, headers })
  @ApiErrors([400, 401, 403, 404, 409])
  async unpublish(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ModerateEventDto,
    @Res({ passthrough: true }) response: VersionResponse,
  ): Promise<AdminEventDto> {
    const event = await this.events.moderate(
      id,
      actor.id,
      EventStatus.Unpublished,
      dto.reason,
    );
    response.setHeader("ETag", etag(event.version));
    return event;
  }

  @Post(":id/remove")
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminRemoveEvent",
    summary: "Мягко удалить мероприятие с причиной",
  })
  @ApiOkResponse({ type: AdminEventDto, headers })
  @ApiErrors([400, 401, 403, 404, 409])
  async remove(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ModerateEventDto,
    @Res({ passthrough: true }) response: VersionResponse,
  ): Promise<AdminEventDto> {
    const event = await this.events.moderate(
      id,
      actor.id,
      EventStatus.Deleted,
      dto.reason,
    );
    response.setHeader("ETag", etag(event.version));
    return event;
  }
}
