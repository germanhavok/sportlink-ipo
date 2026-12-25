import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  StreamableFile,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import {
  CreatePostDto,
  PostDto,
  PostPageDto,
  PostsQueryDto,
} from "../social/social.dto";
import { PostsService } from "./posts.service";

@ApiTags("posts")
@Controller("api/v1")
export class PostsController {
  constructor(private readonly posts: PostsService) {}
  @Post("posts")
  @Auth()
  @ApiOperation({
    operationId: "createPost",
    summary: "Опубликовать текст или одно фото",
  })
  @ApiCreatedResponse({ type: PostDto })
  @ApiErrors([400, 401, 403, 413])
  create(
    @Body() dto: CreatePostDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<PostDto> {
    return this.posts.create(dto, actor);
  }
  @Get("authors/:id/posts")
  @ApiOperation({
    operationId: "listAuthorPosts",
    summary: "Публичные посты автора, новые сверху",
  })
  @ApiOkResponse({ type: PostPageDto })
  @ApiErrors([400, 404])
  list(
    @Param("id", new ParseIdPipe("Автор не найден")) id: number,
    @Query() query: PostsQueryDto,
  ): Promise<PostPageDto> {
    return this.posts.list(id, query);
  }
  @Get("posts/:id")
  @ApiOperation({ operationId: "getPost", summary: "Публичный пост" })
  @ApiOkResponse({ type: PostDto })
  @ApiErrors([404])
  find(
    @Param("id", new ParseIdPipe("Пост не найден")) id: number,
  ): Promise<PostDto> {
    return this.posts.find(id);
  }
  @Get("posts/:id/photo")
  @ApiOperation({
    operationId: "getPostPhoto",
    summary: "Фото доступного публичного поста",
  })
  @ApiProduces("image/jpeg", "image/png", "image/webp")
  @ApiOkResponse({ schema: { type: "string", format: "binary" } })
  @ApiErrors([404])
  async photo(
    @Param("id", new ParseIdPipe("Фото не найдено")) id: number,
    @Res({ passthrough: true })
    response: { setHeader(name: string, value: string): unknown },
  ): Promise<StreamableFile> {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    const photo = await this.posts.photo(id);
    return new StreamableFile(photo.data, {
      type: photo.mime,
      length: photo.data.length,
      disposition: "inline",
    });
  }
  @Delete("posts/:id")
  @Auth()
  @HttpCode(204)
  @ApiOperation({
    operationId: "deletePost",
    summary: "Удалить собственный пост и фото",
  })
  @ApiNoContentResponse()
  @ApiErrors([401, 403, 404])
  deleteOwn(
    @Param("id", new ParseIdPipe("Пост не найден")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<void> {
    return this.posts.deleteOwn(id, actor);
  }
}
