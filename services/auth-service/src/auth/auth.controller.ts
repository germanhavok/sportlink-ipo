import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { ApiErrors } from "../common/api-responses";
import { ApiException } from "../common/api-exception";
import { Auth, CurrentUser, REFRESH_TOKEN_SECURITY } from "./auth.decorators";
import { AuthService, INVALID_REFRESH_TOKEN_MESSAGE } from "./auth.service";
import { AuthenticatedUser } from "./authenticated-user";
import { extractBearerToken } from "./bearer";
import {
  LoginDto,
  MeDto,
  RegisterOrganizationDto,
  RegisterUserDto,
  TokenPairDto,
  UpdateMeDto,
} from "./dto/auth.dto";

/**
 * Регистрация, вход, обновление токенов, выход и текущий аккаунт.
 */
@ApiTags("auth")
@Controller("api/v1")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  @ApiOperation({
    operationId: "registerUser",
    summary: "Регистрация обычного пользователя",
  })
  @ApiCreatedResponse({
    description: "Создан, выдана пара токенов",
    type: TokenPairDto,
  })
  @ApiErrors([400, 409], { 409: "Логин занят" })
  registerUser(@Body() dto: RegisterUserDto): Promise<TokenPairDto> {
    return this.authService.registerUser(dto);
  }

  @Post("register/organization")
  @ApiOperation({
    operationId: "registerOrganization",
    summary:
      "Регистрация аккаунта организации (заявка на допуск, статус pending)",
  })
  @ApiCreatedResponse({
    description: "Создан, выдана пара токенов",
    type: TokenPairDto,
  })
  @ApiErrors([400, 409], { 409: "Логин занят" })
  registerOrganization(
    @Body() dto: RegisterOrganizationDto,
  ): Promise<TokenPairDto> {
    return this.authService.registerOrganization(dto);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: "login", summary: "Вход по логину и паролю" })
  @ApiOkResponse({ description: "Пара токенов", type: TokenPairDto })
  @ApiErrors([400, 401], { 401: "Неверный логин или пароль" })
  login(@Body() dto: LoginDto): Promise<TokenPairDto> {
    return this.authService.login(dto);
  }

  @Get("refresh_tokens_pair")
  @ApiBearerAuth(REFRESH_TOKEN_SECURITY)
  @ApiOperation({
    operationId: "refreshTokensPair",
    summary:
      "Новая пара токенов по refresh-токену (Authorization: Bearer <refresh_token>)",
  })
  @ApiOkResponse({ description: "Пара токенов", type: TokenPairDto })
  @ApiErrors([401])
  refreshTokensPair(
    @Headers("authorization") authorization: string | undefined,
  ): Promise<TokenPairDto> {
    const token = extractBearerToken(authorization);
    if (!token) {
      throw ApiException.unauthorized(INVALID_REFRESH_TOKEN_MESSAGE);
    }
    return this.authService.refresh(token);
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Auth()
  @ApiOperation({
    operationId: "logout",
    summary: "Выход: отзыв текущей сессии",
  })
  @ApiNoContentResponse({ description: "Сессия отозвана" })
  @ApiErrors([401])
  logout(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.authService.logout(user);
  }

  @Get("me")
  @Auth()
  @ApiOperation({ operationId: "getMe", summary: "Текущий аккаунт" })
  @ApiOkResponse({ description: "Текущий аккаунт", type: MeDto })
  @ApiErrors([401])
  getMe(@CurrentUser() user: AuthenticatedUser): Promise<MeDto> {
    return this.authService.me(user);
  }

  @Patch("me")
  @Auth()
  @ApiOperation({
    operationId: "updateMe",
    summary: "Изменить имя и логин текущего аккаунта",
  })
  @ApiOkResponse({ description: "Обновлённый аккаунт", type: MeDto })
  @ApiErrors([400, 401, 409], { 409: "Логин занят" })
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMeDto,
  ): Promise<MeDto> {
    return this.authService.updateMe(user, dto);
  }
}
