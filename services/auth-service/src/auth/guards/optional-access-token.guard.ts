import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { AuthService } from "../auth.service";
import { AuthenticatedRequest } from "../authenticated-user";
import { extractBearerToken } from "../bearer";
import { ApiException } from "../../common/api-exception";

/** Пропускает гостя без заголовка, но проверяет подпись и сессию переданного JWT. */
@Injectable()
export class OptionalAccessTokenGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.headers.authorization === undefined) return true;
    const token = extractBearerToken(request.headers.authorization);
    if (!token) throw ApiException.unauthorized();
    request.user = await this.authService.authenticateAccess(token);
    return true;
  }
}
