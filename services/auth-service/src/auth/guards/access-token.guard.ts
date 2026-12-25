import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { ApiException } from "../../common/api-exception";
import { AuthService } from "../auth.service";
import { AuthenticatedRequest } from "../authenticated-user";
import { extractBearerToken } from "../bearer";

/**
 * Пропускает запрос только с действующим access-токеном в заголовке
 * `Authorization` и кладёт текущего пользователя в `request.user`.
 * Отсутствующий или недействительный токен, отозванная или истёкшая сессия
 * дают 401.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      throw ApiException.unauthorized(
        "Требуется авторизация: передайте access-токен",
      );
    }
    request.user = await this.authService.authenticateAccess(token);
    return true;
  }
}
