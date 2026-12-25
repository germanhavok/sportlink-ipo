import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import {
  AdminPostDto,
  AdminPostPageDto,
  AdminPostsQueryDto,
  HidePostDto,
} from "../social/social.dto";
import { UserRole } from "../users/user-role.enum";
import { PostModerationService } from "./post-moderation.service";

@ApiTags("posts")
@Controller("api/v1/admin/posts")
@Auth(UserRole.Admin)
export class PostModerationController {
  constructor(private readonly moderation: PostModerationService) {}

  @Get()
  @ApiOperation({
    operationId: "adminListPosts",
    summary: "Посты для модерации",
  })
  @ApiOkResponse({ type: AdminPostPageDto })
  @ApiErrors([400, 401, 403])
  list(
    @Query() query: AdminPostsQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AdminPostPageDto> {
    return this.moderation.list(query, actor);
  }

  @Post(":id/hide")
  @HttpCode(200)
  @ApiOperation({
    operationId: "adminHidePost",
    summary: "Скрыть пост с обязательной причиной",
  })
  @ApiOkResponse({ type: AdminPostDto })
  @ApiErrors([400, 401, 403, 404, 409])
  hide(
    @Param("id", new ParseIdPipe("Пост не найден")) id: number,
    @Body() dto: HidePostDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AdminPostDto> {
    return this.moderation.hide(id, dto.reason, actor);
  }
}
