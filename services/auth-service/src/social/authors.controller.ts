import { Controller, Get, Param, Query, Header } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiOkResponse } from "@nestjs/swagger";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { ApiErrors } from "../common/api-responses";
import { AuthorsService } from "./authors.service";
import { AuthorDto, AuthorPageDto, PostsQueryDto } from "./social.dto";
@ApiTags("authors")
@Controller("api/v1/authors")
export class AuthorsController {
  constructor(private readonly authors: AuthorsService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOperation({
    operationId: "listPublicAuthors",
    summary: "Публичные авторы для подписки",
  })
  @ApiOkResponse({ type: AuthorPageDto })
  @ApiErrors([400])
  list(@Query() query: PostsQueryDto): Promise<AuthorPageDto> {
    return this.authors.list(query);
  }
  @Get(":id")
  @Header("Cache-Control", "no-store")
  @ApiOperation({
    operationId: "getPublicAuthor",
    summary: "Публичный профиль автора",
  })
  @ApiOkResponse({ type: AuthorDto })
  @ApiErrors([400, 404])
  get(
    @Param("id", new ParseIdPipe("Автор не найден")) id: number,
  ): Promise<AuthorDto> {
    return this.authors.findPublic(id);
  }
}
