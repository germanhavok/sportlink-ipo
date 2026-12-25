import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
  Query,
} from "@nestjs/common";
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import {
  PostPageDto,
  PostsQueryDto,
  SubscriptionDto,
} from "../social/social.dto";
import { UserRole } from "../users/user-role.enum";
import { SubscriptionsService } from "./subscriptions.service";
import { SubscribedAuthorPageDto } from "./subscriptions.dto";

@ApiTags("subscriptions")
@Controller("api/v1")
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get("subscriptions")
  @Auth(UserRole.User)
  @ApiOperation({
    operationId: "listMySubscriptions",
    summary: "Мои подписки, включая недоступных авторов",
  })
  @ApiOkResponse({ type: SubscribedAuthorPageDto })
  @ApiErrors([400, 401, 403])
  listFollowing(
    @Query() query: PostsQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<SubscribedAuthorPageDto> {
    return this.subscriptions.listFollowing(query, actor);
  }

  @Get("authors/:id/subscription")
  @Auth()
  @ApiOperation({
    operationId: "getAuthorSubscription",
    summary: "Проверить подписку на автора",
  })
  @ApiOkResponse({ type: SubscriptionDto })
  @ApiErrors([400, 401, 404])
  status(
    @Param("id", new ParseIdPipe("Автор не найден")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<SubscriptionDto> {
    return this.subscriptions.status(id, actor);
  }

  @Put("authors/:id/subscription")
  @Auth(UserRole.User)
  @ApiOperation({
    operationId: "followAuthor",
    summary: "Подписаться на автора",
  })
  @ApiOkResponse({ type: SubscriptionDto })
  @ApiErrors([400, 401, 403, 404])
  follow(
    @Param("id", new ParseIdPipe("Автор не найден")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<SubscriptionDto> {
    return this.subscriptions.follow(id, actor);
  }

  @Delete("authors/:id/subscription")
  @Auth(UserRole.User)
  @HttpCode(204)
  @ApiOperation({
    operationId: "unfollowAuthor",
    summary: "Отписаться от автора",
  })
  @ApiNoContentResponse()
  @ApiErrors([400, 401, 403, 404])
  unfollow(
    @Param("id", new ParseIdPipe("Автор не найден")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<void> {
    return this.subscriptions.unfollow(id, actor);
  }

  @Get("feed")
  @Auth()
  @ApiOperation({
    operationId: "getMyFeed",
    summary: "Посты авторов, на которых я подписан",
  })
  @ApiOkResponse({ type: PostPageDto })
  @ApiErrors([400, 401])
  feed(
    @Query() query: PostsQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<PostPageDto> {
    return this.subscriptions.feed(query, actor);
  }
}
