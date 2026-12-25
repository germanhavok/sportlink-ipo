import { Logger } from "@nestjs/common";
import { PushConfig } from "../config/push.config";
import { FirebasePushSender } from "./firebase-push-sender";
import { DisabledPushSender, PushSender } from "./push-sender";

/**
 * Создаёт отправителя пушей при старте сервиса и пишет в лог итог
 * инициализации. Без конфига (причину уже записал `loadPushConfig`) или при
 * ошибке Firebase, например нечитаемом ключе, пуши отключаются, а сервис
 * продолжает работу.
 *
 * @param createFirebase фабрика FCM-отправителя; подменяется в тестах
 */
export function createPushSender(
  config: PushConfig | null,
  logger = new Logger("PushNotifications"),
  createFirebase: (config: PushConfig) => PushSender = (value) =>
    FirebasePushSender.fromConfig(value),
): PushSender {
  if (!config) {
    logger.warn("Пуш-уведомления отключены");
    return new DisabledPushSender();
  }
  try {
    const sender = createFirebase(config);
    logger.log(
      `Пуш-уведомления включены: FCM, проект ${config.projectId}, аккаунт ${config.clientEmail}`,
    );
    return sender;
  } catch (error) {
    logger.error(
      `Пуш-уведомления отключены: не удалось инициализировать Firebase (${error instanceof Error ? error.message : String(error)})`,
    );
    return new DisabledPushSender();
  }
}
