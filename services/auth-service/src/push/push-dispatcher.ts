import { Inject, Injectable, Logger } from "@nestjs/common";
import { CLOCK, Clock } from "../common/clock";
import { PUSH_SENDER, PushMessage, PushSender } from "./push-sender";
import {
  PUSH_TOKENS_REPOSITORY,
  PushTokensRepository,
} from "./push-tokens.repository";

/** Отправляет пуш получателям, не влияя на вызывающее действие. */
export interface PushPort {
  /** Никогда не отклоняется: ошибки доставки только логируются. */
  dispatch(userIds: number[], message: PushMessage): Promise<void>;
}

export const PUSH_PORT = Symbol("PUSH_PORT");

/**
 * Рассылает пуш на браузеры активных сессий получателей и удаляет токены,
 * которые FCM признал недействительными. Доставка негарантированная:
 * уведомление на сайте уже сохранено, пуш лишь сообщает о нём.
 */
@Injectable()
export class PushDispatcher implements PushPort {
  private readonly logger = new Logger(PushDispatcher.name);

  constructor(
    @Inject(PUSH_TOKENS_REPOSITORY)
    private readonly tokens: PushTokensRepository,
    @Inject(PUSH_SENDER) private readonly sender: PushSender,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async dispatch(userIds: number[], message: PushMessage): Promise<void> {
    if (!this.sender.enabled || !userIds.length) return;
    try {
      const tokens = await this.tokens.findActiveTokens(
        [...new Set(userIds)],
        this.clock.now(),
      );
      if (!tokens.length) return;
      const { invalidTokens } = await this.sender.send(tokens, message);
      if (invalidTokens.length) await this.tokens.deleteTokens(invalidTokens);
    } catch (error) {
      this.logger.warn(
        `Не удалось отправить пуш ${message.type} (${message.id})`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
