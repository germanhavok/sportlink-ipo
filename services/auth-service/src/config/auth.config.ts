import { Logger } from "@nestjs/common";
import { EnvReader } from "./database.options";

export interface AuthConfig {
  jwtSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
}

export const AUTH_CONFIG = Symbol("AUTH_CONFIG");

const DEV_FALLBACK_SECRET = "dev-only-insecure-secret-change-me";
const DEFAULT_ACCESS_TTL_SECONDS = 900;
const DEFAULT_REFRESH_TTL_SECONDS = 2_592_000;

function positiveInt(raw: string | undefined, fallback: number): number {
  const parsed = raw === undefined ? Number.NaN : Number(raw);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Читает настройки токенов из окружения. Без `AUTH_JWT_SECRET` в
 * production сервис не стартует, в остальных окружениях используется
 * небезопасный секрет для разработки с предупреждением в лог. Некорректные
 * TTL заменяются значениями по умолчанию (900 и 2592000 секунд).
 *
 * @throws Error, если `NODE_ENV=production` и `AUTH_JWT_SECRET` не задан
 */
export function loadAuthConfig(
  env: EnvReader,
  logger = new Logger("AuthConfig"),
): AuthConfig {
  let jwtSecret = env("AUTH_JWT_SECRET");
  if (!jwtSecret) {
    if (env("NODE_ENV") === "production") {
      throw new Error("AUTH_JWT_SECRET обязателен в production");
    }
    logger.warn(
      "AUTH_JWT_SECRET не задан, используется небезопасный секрет для разработки",
    );
    jwtSecret = DEV_FALLBACK_SECRET;
  }
  return {
    jwtSecret,
    accessTtlSeconds: positiveInt(
      env("AUTH_ACCESS_TTL_SECONDS"),
      DEFAULT_ACCESS_TTL_SECONDS,
    ),
    refreshTtlSeconds: positiveInt(
      env("AUTH_REFRESH_TTL_SECONDS"),
      DEFAULT_REFRESH_TTL_SECONDS,
    ),
  };
}
