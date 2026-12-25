import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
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
import { OptionalAccessTokenGuard } from "../auth/guards/optional-access-token.guard";
import { ApiErrors } from "../common/api-responses";
import { ErrorResponseDto } from "../common/error-response.dto";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { UserRole } from "../users/user-role.enum";
import {
  AdminPublicProfilesDto,
  AdminPublicProfilesQueryDto,
  FeaturedPeopleDto,
  FeaturedPeopleQueryDto,
  HidePublicProfileDto,
  MyPublicProfileDto,
  PublicProfileDto,
  PublicProfilePhotoInputDto,
  UpdatePublicProfileDto,
} from "./public-profiles.dto";
import {
  MAX_PUBLIC_PHOTO_BYTES,
  PublicProfilesService,
  PublicProfileUpload,
} from "./public-profiles.service";
import { FeaturedStatus } from "./user-public-profile.entity";

const CACHE_CONTROL = "max-age=0, must-revalidate";
const NOT_FOUND = "Публичный профиль не найден";

/** Позволяет участнику управлять независимыми согласиями и фотографией своего профиля. */
@ApiTags("public-profiles")
@Controller("api/v1/me/public-profile")
@Auth(UserRole.User)
export class MyPublicProfileController {
  constructor(private readonly profiles: PublicProfilesService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOperation({
    operationId: "getMyPublicProfile",
    summary: "Мои настройки публичного профиля",
  })
  @ApiOkResponse({ type: MyPublicProfileDto })
  @ApiErrors([401, 403])
  get(@CurrentUser() user: AuthenticatedUser): Promise<MyPublicProfileDto> {
    return this.profiles.getMine(user.id);
  }

  @Put()
  @ApiOperation({
    operationId: "updateMyPublicProfile",
    summary: "Частично изменить публичный профиль и согласия",
  })
  @ApiOkResponse({ type: MyPublicProfileDto })
  @ApiErrors([400, 401, 403])
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePublicProfileDto,
  ): Promise<MyPublicProfileDto> {
    return this.profiles.updateMine(user.id, dto);
  }

  @Put("photo")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: {
        fileSize: MAX_PUBLIC_PHOTO_BYTES,
        files: 1,
        fields: 1,
      },
    }),
  )
  @ApiOperation({
    operationId: "uploadMyPublicProfilePhoto",
    summary: "Загрузить фотографию с прошедшей встречи",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file", "eventId"],
      properties: {
        file: {
          type: "string",
          format: "binary",
          description: "WebP, JPEG или PNG, не больше 1 МБ",
        },
        eventId: { type: "integer", minimum: 1 },
      },
    },
  })
  @ApiOkResponse({ type: MyPublicProfileDto })
  @ApiErrors([400, 401, 403])
  @ApiResponse({
    status: 413,
    type: ErrorResponseDto,
    description: "Фотография превышает 1 МБ",
  })
  @ApiResponse({
    status: 422,
    type: ErrorResponseDto,
    description:
      "Недопустимая фотография или нет подтверждённого участия в прошедшей встрече",
  })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PublicProfilePhotoInputDto,
    @UploadedFile() file: PublicProfileUpload | undefined,
  ): Promise<MyPublicProfileDto> {
    return this.profiles.uploadPhoto(user.id, dto.eventId, file);
  }

  @Delete("photo")
  @ApiOperation({
    operationId: "deleteMyPublicProfilePhoto",
    summary: "Удалить мою фотографию",
  })
  @ApiOkResponse({ type: MyPublicProfileDto })
  @ApiErrors([401, 403])
  delete(@CurrentUser() user: AuthenticatedUser): Promise<MyPublicProfileDto> {
    return this.profiles.deletePhoto(user.id);
  }
}

/** Публикует только разрешённые владельцем данные с обязательной перепроверкой кэша. */
@ApiTags("public-profiles")
@Controller("api/v1/public-profiles")
export class PublicProfilesController {
  constructor(private readonly profiles: PublicProfilesService) {}

  @Get(":userId")
  @Header("Cache-Control", CACHE_CONTROL)
  @ApiOperation({
    operationId: "getPublicProfile",
    summary: "Публичная страница участника",
  })
  @ApiParam({ name: "userId", schema: { type: "integer", minimum: 1 } })
  @ApiOkResponse({ type: PublicProfileDto })
  @ApiErrors([404])
  get(
    @Param("userId", new ParseIdPipe(NOT_FOUND)) userId: number,
  ): Promise<PublicProfileDto> {
    return this.profiles.getPublic(userId);
  }

  /**
   * Возвращает фотографию с проверкой согласия и обязательной перепроверкой кэша.
   * Игнорирует query-параметры, в том числе метки обновления фотографии.
   */
  @Get(":userId/photo")
  @Header("Cache-Control", CACHE_CONTROL)
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOperation({
    operationId: "getPublicProfilePhoto",
    summary: "Фотография публичного профиля",
  })
  @ApiParam({ name: "userId", schema: { type: "integer", minimum: 1 } })
  @ApiOkResponse({
    content: {
      "image/webp": { schema: { type: "string", format: "binary" } },
      "image/jpeg": { schema: { type: "string", format: "binary" } },
      "image/png": { schema: { type: "string", format: "binary" } },
    },
  })
  @ApiErrors([404])
  async photo(
    @Param("userId", new ParseIdPipe(NOT_FOUND)) userId: number,
  ): Promise<StreamableFile> {
    const photo = await this.profiles.photo(userId);
    return new StreamableFile(photo.data, {
      type: photo.mime,
      disposition: "inline",
      length: photo.data.length,
    });
  }
}

/** Показывает гостю случайные одобренные карточки, пользователю — подборку с объяснениями. */
@ApiTags("public-profiles")
@Controller("api/v1/featured-people")
export class FeaturedPeopleController {
  constructor(private readonly profiles: PublicProfilesService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @UseGuards(OptionalAccessTokenGuard)
  @ApiBearerAuth(ACCESS_TOKEN_SECURITY)
  @ApiOperation({
    operationId: "getFeaturedPeople",
    summary: "Участники сообщества",
    security: [{}, { [ACCESS_TOKEN_SECURITY]: [] }],
  })
  @ApiOkResponse({ type: FeaturedPeopleDto })
  @ApiErrors([400, 401])
  get(
    @Req() request: AuthenticatedRequest,
    @Query() query: FeaturedPeopleQueryDto,
  ): Promise<FeaturedPeopleDto> {
    return this.profiles.featured(request.user?.id, query.limit);
  }
}

/** Ограничивает очередь и решения модерации ролью администратора. */
@ApiTags("admin-public-profiles")
@Controller("api/v1/admin/public-profiles")
@Auth(UserRole.Admin)
export class AdminPublicProfilesController {
  constructor(private readonly profiles: PublicProfilesService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOperation({
    operationId: "listAdminPublicProfiles",
    summary: "Очередь модерации публичных профилей",
  })
  @ApiOkResponse({ type: AdminPublicProfilesDto })
  @ApiErrors([400, 401, 403])
  list(
    @Query() query: AdminPublicProfilesQueryDto,
  ): Promise<AdminPublicProfilesDto> {
    return this.profiles.list(query);
  }

  @Post(":userId/approve")
  @ApiOperation({
    operationId: "approvePublicProfile",
    summary: "Одобрить карточку участника",
  })
  @ApiParam({ name: "userId", schema: { type: "integer", minimum: 1 } })
  @ApiResponse({ status: 201, type: MyPublicProfileDto })
  @ApiErrors([401, 403, 404, 409])
  approve(
    @Param("userId", new ParseIdPipe(NOT_FOUND)) userId: number,
  ): Promise<MyPublicProfileDto> {
    return this.profiles.moderate(userId, FeaturedStatus.Approved);
  }

  @Post(":userId/hide")
  @ApiOperation({
    operationId: "hidePublicProfile",
    summary: "Скрыть карточку участника с объяснением",
  })
  @ApiParam({ name: "userId", schema: { type: "integer", minimum: 1 } })
  @ApiResponse({ status: 201, type: MyPublicProfileDto })
  @ApiErrors([400, 401, 403, 404, 409])
  hide(
    @Param("userId", new ParseIdPipe(NOT_FOUND)) userId: number,
    @Body() dto: HidePublicProfileDto,
  ): Promise<MyPublicProfileDto> {
    return this.profiles.moderate(userId, FeaturedStatus.Hidden, dto.reason);
  }
}
