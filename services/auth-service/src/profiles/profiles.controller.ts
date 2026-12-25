import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Put,
} from "@nestjs/common";
import {
  ApiBody,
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
import { UserRole } from "../users/user-role.enum";
import {
  UpdateProfileDto,
  UpsertSportInterestDto,
} from "./dto/profile-input.dto";
import { ProfileDto, SportInterestDto } from "./dto/profile.dto";
import { ProfilesService } from "./profiles.service";

const SPORT_NOT_FOUND_MESSAGE = "Вид спорта не найден";

/**
 * Профиль участника: только роль `user`.
 */
@ApiTags("profile")
@Controller("api/v1/me")
@Auth(UserRole.User)
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get("profile")
  @ApiOperation({
    operationId: "getMyProfile",
    summary: "Мой профиль, интересы и заполненность",
  })
  @ApiOkResponse({ type: ProfileDto })
  @ApiErrors([401, 403])
  getMyProfile(@CurrentUser() user: AuthenticatedUser): Promise<ProfileDto> {
    return this.profilesService.get(user.id);
  }

  @Patch("profile")
  @ApiOperation({
    operationId: "updateMyProfile",
    summary: "Изменить публичность, радиус, удобное время, отметку знакомства",
  })
  @ApiOkResponse({ type: ProfileDto })
  @ApiErrors([400, 401, 403])
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileDto> {
    return this.profilesService.update(user.id, dto);
  }

  @Put("sports/:sportId")
  @ApiOperation({
    operationId: "upsertMySport",
    summary: "Добавить или изменить интерес к виду спорта",
  })
  @ApiParam({ name: "sportId", schema: { type: "integer", minimum: 1 } })
  @ApiBody({ type: UpsertSportInterestDto, required: false })
  @ApiOkResponse({ type: SportInterestDto })
  @ApiErrors([400, 401, 403, 404])
  upsertMySport(
    @CurrentUser() user: AuthenticatedUser,
    @Param("sportId", new ParseIdPipe(SPORT_NOT_FOUND_MESSAGE))
    sportId: number,
    @Body() dto: UpsertSportInterestDto,
  ): Promise<SportInterestDto> {
    return this.profilesService.upsertSport(user.id, sportId, dto);
  }

  @Delete("sports/:sportId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "deleteMySport",
    summary: "Удалить интерес к виду спорта",
  })
  @ApiParam({ name: "sportId", schema: { type: "integer", minimum: 1 } })
  @ApiNoContentResponse({ description: "Удалён" })
  @ApiErrors([401, 403, 404])
  deleteMySport(
    @CurrentUser() user: AuthenticatedUser,
    @Param("sportId", new ParseIdPipe(SPORT_NOT_FOUND_MESSAGE))
    sportId: number,
  ): Promise<void> {
    return this.profilesService.deleteSport(user.id, sportId);
  }
}
