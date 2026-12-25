import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import {
  ACCESS_TOKEN_SECURITY,
  Auth,
  CurrentUser,
} from "../auth/auth.decorators";
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { UserRole } from "../users/user-role.enum";
import {
  CommentsQueryDto,
  CreateEventCommentDto,
  EventCommentDto,
  EventCommentPageDto,
  HideCommentDto,
} from "./comments.dto";
import { CommentsService } from "./comments.service";
import { OptionalAccessTokenGuard } from "../auth/guards/optional-access-token.guard";

/** Предоставляет публичное обсуждение и защищённые действия автора и модератора. */
@ApiTags("comments")
@Controller("api/v1")
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Get("events/:id/comments")
  @UseGuards(OptionalAccessTokenGuard)
  @ApiOperation({
    operationId: "listEventComments",
    summary: "Обсуждение мероприятия",
    security: [{}, { [ACCESS_TOKEN_SECURITY]: [] }],
  })
  @ApiOkResponse({ type: EventCommentPageDto })
  @ApiErrors([400, 401, 404])
  list(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Query() query: CommentsQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<EventCommentPageDto> {
    return this.comments.list(id, query, request.user);
  }

  @Post("events/:id/comments")
  @Auth()
  @ApiOperation({
    operationId: "createEventComment",
    summary: "Задать вопрос или ответить",
  })
  @ApiCreatedResponse({ type: EventCommentDto })
  @ApiErrors([400, 401, 404, 409])
  create(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Body() dto: CreateEventCommentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventCommentDto> {
    return this.comments.create(id, dto, actor);
  }

  @Delete("events/:id/comments/:commentId")
  @Auth()
  @HttpCode(204)
  @ApiOperation({
    operationId: "deleteEventComment",
    summary: "Удалить своё сообщение",
  })
  @ApiNoContentResponse()
  @ApiErrors([400, 401, 403, 404])
  deleteOwn(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Param("commentId", new ParseIdPipe("Сообщение не найдено"))
    commentId: number,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<void> {
    return this.comments.deleteOwn(id, commentId, actor);
  }

  @Post("admin/comments/:commentId/hide")
  @Auth(UserRole.Admin)
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminHideComment",
    summary: "Скрыть сообщение с причиной",
  })
  @ApiOkResponse({ type: EventCommentDto })
  @ApiErrors([400, 401, 403, 404])
  hide(
    @Param("commentId", new ParseIdPipe("Сообщение не найдено")) id: number,
    @Body() dto: HideCommentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventCommentDto> {
    return this.comments.hide(id, dto.reason, actor);
  }

  /** Возвращает ошибочно скрытое сообщение в публичное обсуждение. */
  @Post("admin/comments/:commentId/restore")
  @Auth(UserRole.Admin)
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminRestoreComment",
    summary: "Вернуть скрытый комментарий",
  })
  @ApiOkResponse({ type: EventCommentDto })
  @ApiErrors([400, 401, 403, 404])
  restore(
    @Param("commentId", new ParseIdPipe("Сообщение не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventCommentDto> {
    return this.comments.restore(id, actor);
  }

  @Get("admin/events/:id/comments")
  @Auth(UserRole.Admin)
  @ApiOperation({
    operationId: "adminListEventComments",
    summary: "Обсуждение с причинами скрытия",
  })
  @ApiOkResponse({ type: EventCommentPageDto })
  @ApiErrors([400, 401, 403, 404])
  adminList(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Query() query: CommentsQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<EventCommentPageDto> {
    return this.comments.list(id, query, actor);
  }
}
