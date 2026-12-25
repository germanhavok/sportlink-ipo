import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { ApiException } from "../common/api-exception";
import { UserRole } from "../users/user-role.enum";
import { AuthenticatedRequest, AuthenticatedUser } from "./authenticated-user";
import { AccessTokenGuard } from "./guards/access-token.guard";
import { RolesGuard } from "./guards/roles.guard";
import { Roles } from "./roles.decorator";

export const ACCESS_TOKEN_SECURITY = "access-token";
export const REFRESH_TOKEN_SECURITY = "refresh-token";

/**
 * Закрывает метод или контроллер access-токеном и, если переданы роли,
 * ограничивает доступ этими ролями. Заодно отмечает схему безопасности
 * `access-token` в OpenAPI.
 */
export function Auth(...roles: UserRole[]): MethodDecorator & ClassDecorator {
  return applyDecorators(
    UseGuards(AccessTokenGuard, RolesGuard),
    ...(roles.length > 0 ? [Roles(...roles)] : []),
    ApiBearerAuth(ACCESS_TOKEN_SECURITY),
  );
}

/**
 * Подставляет в параметр обработчика текущего пользователя, которого
 * положил `AccessTokenGuard`.
 *
 * @throws ApiException 401, если обработчик не защищён `@Auth()`
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user) {
      throw ApiException.unauthorized();
    }
    return user;
  },
);
