import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiException } from "../../common/api-exception";
import { UserRole } from "../../users/user-role.enum";
import { AuthenticatedRequest } from "../authenticated-user";
import { ROLES_KEY } from "../roles.decorator";

/**
 * Проверяет роль текущего пользователя по метаданным `@Roles(...)` метода
 * или контроллера. Без `@Roles` пропускает любой аутентифицированный запрос.
 * Должен стоять после `AccessTokenGuard`.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles || roles.length === 0) {
      return true;
    }
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) {
      throw ApiException.unauthorized();
    }
    if (!roles.includes(user.role)) {
      throw ApiException.forbidden();
    }
    return true;
  }
}
