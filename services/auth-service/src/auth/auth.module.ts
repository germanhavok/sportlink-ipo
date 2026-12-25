import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CLOCK, systemClock } from "../common/clock";
import { AUTH_CONFIG, loadAuthConfig } from "../config/auth.config";
import { AdminBootstrapService } from "./admin-bootstrap.service";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AccessTokenGuard } from "./guards/access-token.guard";
import { RolesGuard } from "./guards/roles.guard";
import { OptionalAccessTokenGuard } from "./guards/optional-access-token.guard";

/**
 * Аутентификация и сессии. Экспортирует `AuthService`, guards и часы,
 * чтобы другие модули могли закрывать эндпоинты декоратором `@Auth()`.
 */
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AccessTokenGuard,
    OptionalAccessTokenGuard,
    RolesGuard,
    AdminBootstrapService,
    {
      provide: AUTH_CONFIG,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        loadAuthConfig((name) => config.get<string>(name)),
    },
    { provide: CLOCK, useValue: systemClock },
  ],
  exports: [
    AuthService,
    AccessTokenGuard,
    OptionalAccessTokenGuard,
    RolesGuard,
    CLOCK,
  ],
})
export class AuthModule {}
