import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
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
import { PushTokenStatusDto, RegisterPushTokenDto } from "./push.dto";
import { PushTokensService } from "./push-tokens.service";

/** Пуш-токен браузера, привязанный к сессии текущего access-токена. */
@ApiTags("push")
@Controller("api/v1/me/push-token")
@Auth()
export class PushTokensController {
  constructor(private readonly pushTokens: PushTokensService) {}

  @Get()
  @ApiOperation({
    operationId: "getMyPushToken",
    summary: "Пуш-токен текущей сессии",
  })
  @ApiOkResponse({ type: PushTokenStatusDto })
  @ApiErrors([401])
  get(@CurrentUser() user: AuthenticatedUser): Promise<PushTokenStatusDto> {
    return this.pushTokens.get(user);
  }

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "registerMyPushToken",
    summary: "Подключить пуши для текущей сессии",
  })
  @ApiNoContentResponse({ description: "Токен привязан к сессии" })
  @ApiErrors([400, 401, 409], {
    409: "Токен параллельно регистрирует другая сессия",
  })
  register(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterPushTokenDto,
  ): Promise<void> {
    return this.pushTokens.register(user, dto);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "deleteMyPushToken",
    summary: "Отключить пуши для текущей сессии",
  })
  @ApiNoContentResponse({ description: "Пуши для сессии отключены" })
  @ApiErrors([401])
  remove(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.pushTokens.remove(user);
  }
}
