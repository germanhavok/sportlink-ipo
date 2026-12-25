import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { ParticipationDto } from "../participations/dto/participation.dto";
import { UserRole } from "../users/user-role.enum";
import {
  AcceptInviteDto,
  CreateInvitationDto,
  CreateInviteDto,
  InviteDto,
  InvitePreviewDto,
} from "./invite.dto";
import { InvitesService } from "./invites.service";

@ApiTags("invites")
@Controller("api/v1")
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post("events/:id/invites")
  @Auth()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    operationId: "createEventInvite",
    summary: "Создать ссылку-приглашение",
  })
  @ApiCreatedResponse({ type: InviteDto })
  @ApiErrors([400, 401, 403, 404, 409])
  create(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: CreateInviteDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.invites.create(id, dto, actor);
  }

  @Post("events/:id/invitations")
  @Auth()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    operationId: "createEventInvitation",
    summary: "Пригласить подходящего человека",
  })
  @ApiParam({ name: "id", schema: { type: "integer", minimum: 1 } })
  @ApiCreatedResponse({ type: InviteDto })
  @ApiErrors([400, 401, 403, 404, 409])
  invite(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: CreateInvitationDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.invites.invite(id, dto, actor);
  }

  @Get("events/:id/invites")
  @Auth()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    operationId: "listEventInvites",
    summary: "Ссылки-приглашения мероприятия",
  })
  @ApiOkResponse({ type: InviteDto, isArray: true })
  @ApiErrors([401, 403, 404])
  list(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.invites.list(id, actor);
  }

  @Delete("events/:id/invites/:inviteId")
  @Auth()
  @HttpCode(204)
  @ApiOperation({
    operationId: "revokeEventInvite",
    summary: "Отозвать ссылку-приглашение",
  })
  @ApiNoContentResponse()
  @ApiErrors([401, 403, 404])
  revoke(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("inviteId", new ParseIdPipe("Приглашение не найдено"))
    inviteId: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.invites.revoke(id, inviteId, actor);
  }

  @Get("invites/:token")
  @Header("Cache-Control", "no-store")
  @ApiOperation({ operationId: "getInvite", summary: "Превью приглашения" })
  @ApiParam({
    name: "token",
    schema: { type: "string", pattern: "^[A-Za-z0-9_-]{43}$" },
  })
  @ApiOkResponse({ type: InvitePreviewDto })
  @ApiErrors([404])
  preview(@Param("token") token: string) {
    return this.invites.preview(token);
  }

  @Post("invites/:token/accept")
  @Auth(UserRole.User)
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    operationId: "acceptInvite",
    summary: "Принять приглашение — сразу «Вы записаны»",
  })
  @ApiParam({
    name: "token",
    schema: { type: "string", pattern: "^[A-Za-z0-9_-]{43}$" },
  })
  @ApiOkResponse({ type: ParticipationDto })
  @ApiErrors([400, 401, 403, 404, 409])
  accept(
    @Param("token") token: string,
    @Body() dto: AcceptInviteDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.invites.accept(token, dto, actor);
  }
}
