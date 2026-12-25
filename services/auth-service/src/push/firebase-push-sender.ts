import { cert, getApps, initializeApp } from "firebase-admin/app";
import {
  BatchResponse,
  getMessaging,
  MulticastMessage,
} from "firebase-admin/messaging";
import { PushConfig } from "../config/push.config";
import { PushMessage, PushSender, PushSendResult } from "./push-sender";

/** Лимит FCM на число токенов в одном `sendEachForMulticast`. */
export const FCM_MULTICAST_LIMIT = 500;

/** Сколько FCM хранит пуш для офлайн-браузера, секунд. */
export const PUSH_TTL_SECONDS = 86_400;

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

const FIREBASE_APP_NAME = "championship-push";

export interface MulticastClient {
  sendEachForMulticast(message: MulticastMessage): Promise<BatchResponse>;
}

/**
 * Собирает data-only сообщение: показ уведомления в фоне и в открытой
 * вкладке выполняет сайт, поэтому в обоих случаях оно выглядит одинаково и
 * не дублируется SDK.
 */
export function buildMulticastMessage(
  tokens: string[],
  message: PushMessage,
): MulticastMessage {
  return {
    tokens,
    data: {
      id: message.id,
      type: message.type,
      title: message.title,
      body: message.body,
      link: message.link ?? "",
    },
    webpush: {
      headers: { Urgency: "high", TTL: String(PUSH_TTL_SECONDS) },
    },
  };
}

/** Отправляет пуши через Firebase Cloud Messaging (HTTP v1). */
export class FirebasePushSender implements PushSender {
  readonly enabled = true;

  constructor(private readonly client: MulticastClient) {}

  /** Создаёт отправителя; приложение Firebase с тем же именем переиспользуется. */
  static fromConfig(config: PushConfig): FirebasePushSender {
    const existing = getApps().find((app) => app.name === FIREBASE_APP_NAME);
    const app =
      existing ??
      initializeApp(
        {
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        },
        FIREBASE_APP_NAME,
      );
    return new FirebasePushSender(getMessaging(app));
  }

  /**
   * Рассылает сообщение пачками по 500 токенов.
   *
   * @throws ошибку FCM, если пачку не удалось отправить целиком (например, неверные учётные данные)
   */
  async send(tokens: string[], message: PushMessage): Promise<PushSendResult> {
    const invalidTokens: string[] = [];
    for (let start = 0; start < tokens.length; start += FCM_MULTICAST_LIMIT) {
      const chunk = tokens.slice(start, start + FCM_MULTICAST_LIMIT);
      const result = await this.client.sendEachForMulticast(
        buildMulticastMessage(chunk, message),
      );
      result.responses.forEach((response, index) => {
        if (
          !response.success &&
          response.error &&
          INVALID_TOKEN_CODES.has(response.error.code)
        )
          invalidTokens.push(chunk[index]);
      });
    }
    return { invalidTokens };
  }
}
