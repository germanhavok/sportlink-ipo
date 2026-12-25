import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import {
  MarkNotificationsReadDto,
  NotificationListDto,
  NotificationsQueryDto,
  UnreadNotificationsCountDto,
} from "./notifications.dto";
import { NotificationsService } from "./notifications.service";

/** Предоставляет колокольчик уведомлений любому авторизованному аккаунту. */
@ApiTags("notifications")
@Controller("api/v1/me/notifications")
@Auth()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({
    operationId: "listMyNotifications",
    summary: "Мои уведомления",
  })
  @ApiOkResponse({ type: NotificationListDto })
  @ApiErrors([400, 401])
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationsQueryDto,
  ): Promise<NotificationListDto> {
    return this.notifications.list(user.id, query);
  }

  @Get("unread-count")
  @ApiOperation({
    operationId: "getUnreadNotificationsCount",
    summary: "Число непрочитанных уведомлений",
  })
  @ApiOkResponse({ type: UnreadNotificationsCountDto })
  @ApiErrors([401])
  unreadCount(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<UnreadNotificationsCountDto> {
    return this.notifications.unreadCount(user.id);
  }

  @Post("read")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "markNotificationsRead",
    summary: "Отметить уведомления прочитанными",
  })
  @ApiBody({ type: MarkNotificationsReadDto, required: false })
  @ApiNoContentResponse({ description: "Отмечены" })
  @ApiErrors([400, 401])
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body?: MarkNotificationsReadDto,
  ): Promise<void> {
    return this.notifications.markRead(user.id, body?.ids);
  }
}
