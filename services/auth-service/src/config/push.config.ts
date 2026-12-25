import { Logger } from "@nestjs/common";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Учётные данные сервисного аккаунта Firebase для отправки пушей через FCM. */
export interface PushConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

/**
 * JSON сервисного аккаунта Firebase в корне сервиса (рядом с `package.json`,
 * в контейнере — `/app`). Файл не коммитится: см. `.gitignore`.
 */
export const FIREBASE_SERVICE_ACCOUNT_PATH = resolve(
  __dirname,
  "../../firebase-service-account.json",
);

function readField(account: Record<string, unknown>, key: string): string {
  const value = account[key];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Читает учётные данные FCM из JSON сервисного аккаунта (Firebase Console →
 * Project settings → Service accounts → Generate new private key). Без файла
 * пуш-уведомления отключены, а уведомления на сайте работают как прежде.
 * Нечитаемый или неполный файл — ошибка конфигурации: она логируется без
 * содержимого файла, пуши отключаются, сервис продолжает работу.
 *
 * @returns настройки или `null`, если пуши отключены
 */
export function loadPushConfig(
  filePath = FIREBASE_SERVICE_ACCOUNT_PATH,
  logger = new Logger("PushConfig"),
): PushConfig | null {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      logger.warn(
        `Нет файла сервисного аккаунта Firebase (${filePath}), пуш-уведомления отключены`,
      );
    } else {
      logger.error(
        `Пуш-уведомления отключены: не удалось прочитать ${filePath} (${(error as NodeJS.ErrnoException).code ?? "ошибка чтения"})`,
      );
    }
    return null;
  }

  let account: unknown;
  try {
    account = JSON.parse(raw);
  } catch {
    logger.error(`Пуш-уведомления отключены: ${filePath} — не JSON`);
    return null;
  }
  if (typeof account !== "object" || account === null) {
    logger.error(`Пуш-уведомления отключены: ${filePath} — не объект JSON`);
    return null;
  }

  const fields = account as Record<string, unknown>;
  const config = {
    projectId: readField(fields, "project_id"),
    clientEmail: readField(fields, "client_email"),
    privateKey: readField(fields, "private_key"),
  };
  const missing = (
    [
      ["project_id", config.projectId],
      ["client_email", config.clientEmail],
      ["private_key", config.privateKey],
    ] as const
  )
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length) {
    logger.error(
      `Пуш-уведомления отключены: в ${filePath} нет ${missing.join(", ")}`,
    );
    return null;
  }
  return config;
}
