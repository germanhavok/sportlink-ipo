import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Put,
  Patch,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { UserRole } from "../users/user-role.enum";
import {
  JoinEventDto,
  MyParticipationsQueryDto,
  ParticipationQueryDto,
  RejectParticipationDto,
} from "./dto/participation-input.dto";
import {
  MyParticipationPageDto,
  PublicParticipantDto,
  ParticipationDto,
  OrganizerParticipationDto,
  ParticipationPageDto,
} from "./dto/participation.dto";
import {
  BanEventUserDto,
  EventBanDto,
  RemoveParticipationDto,
} from "./dto/event-ban.dto";
import { ParticipationsService } from "./participations.service";
import { CreateEventTeamDto, UpdateEventTeamDto } from "./dto/event-team.dto";
import { EventTeamDto } from "../events/dto/event.dto";

@ApiTags("participations")
@Controller("api/v1")
export class ParticipationsController {
  constructor(private readonly participations: ParticipationsService) {}

  @Post("events/:id/participation")
  @Auth(UserRole.User)
  @ApiOperation({
    operationId: "joinEvent",
    summary: "Записаться или подать заявку",
  })
  @ApiCreatedResponse({ type: ParticipationDto })
  @ApiErrors([400, 401, 403, 404, 409])
  join(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: JoinEventDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.join(id, dto, actor);
  }

  @Post("events/:id/teams")
  @Auth(UserRole.User)
  @ApiOperation({
    operationId: "createEventTeam",
    summary: "Собрать команду и стать капитаном",
  })
  @ApiBody({ type: CreateEventTeamDto, required: false })
  @ApiCreatedResponse({ type: EventTeamDto })
  @ApiErrors([400, 401, 403, 404, 409])
  createTeam(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: CreateEventTeamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.createTeam(id, dto ?? {}, actor);
  }

  @Patch("events/:id/teams/:teamId")
  @Auth(UserRole.User)
  @ApiOperation({
    operationId: "updateEventTeam",
    summary: "Изменить название и объявление команды",
  })
  @ApiOkResponse({ type: EventTeamDto })
  @ApiErrors([400, 401, 403, 404, 409])
  updateTeam(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("teamId", new ParseIdPipe("Команда не найдена")) teamId: number,
    @Body() dto: UpdateEventTeamDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.updateTeam(id, teamId, dto, actor);
  }

  @Delete("events/:id/participation")
  @Auth(UserRole.User)
  @HttpCode(204)
  @ApiOperation({ operationId: "leaveEvent", summary: "Отменить свою запись" })
  @ApiNoContentResponse()
  @ApiErrors([400, 401, 403, 404, 409])
  cancel(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.cancel(id, actor);
  }

  @Get("me/participations")
  @Auth(UserRole.User)
  @ApiOperation({ operationId: "listMyParticipations", summary: "Мои записи" })
  @ApiOkResponse({ type: MyParticipationPageDto })
  @ApiErrors([400, 401, 403])
  own(
    @Query() query: MyParticipationsQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.own(actor, query);
  }

  @Get("events/:id/participations")
  @Auth()
  @ApiOperation({
    operationId: "listEventParticipations",
    summary: "Состав и заявки для организатора",
  })
  @ApiOkResponse({ type: ParticipationPageDto })
  @ApiErrors([400, 401, 403, 404])
  roster(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Query() query: ParticipationQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.roster(id, actor, query);
  }

  @Get("events/:id/participants")
  @ApiOperation({
    operationId: "listEventParticipants",
    summary: "Имена подтверждённых участников",
  })
  @ApiOkResponse({ type: PublicParticipantDto, isArray: true })
  @ApiErrors([400, 404])
  participants(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
  ) {
    return this.participations.publicParticipants(id);
  }

  @Post("events/:id/participations/:pid/remove")
  @Auth()
  @HttpCode(200)
  @ApiOperation({
    operationId: "removeParticipation",
    summary: "Исключить участника с причиной",
  })
  @ApiOkResponse({ type: OrganizerParticipationDto })
  @ApiErrors([400, 401, 403, 404, 409])
  remove(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("pid", new ParseIdPipe("Запись не найдена")) pid: number,
    @Body() dto: RemoveParticipationDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.remove(id, pid, actor, dto.reason);
  }

  @Put("events/:id/bans/:userId")
  @Auth()
  @ApiOperation({
    operationId: "banEventUser",
    summary: "Заблокировать запись на мероприятие",
  })
  @ApiBody({ type: BanEventUserDto, required: false })
  @ApiOkResponse({ type: EventBanDto })
  @ApiErrors([400, 401, 403, 404])
  ban(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("userId", new ParseIdPipe("Участник не найден")) userId: number,
    @Body() dto: BanEventUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.ban(id, userId, actor, dto);
  }

  @Delete("events/:id/bans/:userId")
  @Auth()
  @HttpCode(204)
  @ApiOperation({
    operationId: "unbanEventUser",
    summary: "Разблокировать запись на мероприятие",
  })
  @ApiNoContentResponse()
  @ApiErrors([401, 403, 404])
  unban(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("userId", new ParseIdPipe("Участник не найден")) userId: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.unban(id, userId, actor);
  }

  @Get("events/:id/bans")
  @Auth()
  @ApiOperation({
    operationId: "listEventBans",
    summary: "Список блокировок мероприятия",
  })
  @ApiOkResponse({ type: EventBanDto, isArray: true })
  @ApiErrors([401, 403, 404])
  bans(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.bans(id, actor);
  }

  @Post("events/:id/participations/:pid/approve")
  @Auth()
  @HttpCode(200)
  @ApiOperation({
    operationId: "approveParticipation",
    summary: "Принять заявку",
  })
  @ApiOkResponse({ type: OrganizerParticipationDto })
  @ApiErrors([400, 401, 403, 404, 409])
  approve(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("pid", new ParseIdPipe("Запись не найдена")) pid: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.decide(id, pid, actor, true);
  }

  @Post("events/:id/participations/:pid/reject")
  @Auth()
  @HttpCode(200)
  @ApiOperation({
    operationId: "rejectParticipation",
    summary: "Отклонить заявку",
  })
  @ApiOkResponse({ type: OrganizerParticipationDto })
  @ApiErrors([400, 401, 403, 404, 409])
  reject(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("pid", new ParseIdPipe("Запись не найдена")) pid: number,
    @Body() dto: RejectParticipationDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.participations.decide(id, pid, actor, false, dto.reason);
  }
}
