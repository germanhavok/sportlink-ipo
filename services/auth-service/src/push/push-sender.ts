/** Содержимое пуша. Ссылка — относительный путь сайта, как у уведомления. */
export interface PushMessage {
  /** Уникален для отправки: браузер по нему схлопывает дубли из нескольких вкладок. */
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
}

export interface PushSendResult {
  /** Токены, которые FCM считает недействительными; их нужно удалить. */
  invalidTokens: string[];
}

export interface PushSender {
  readonly enabled: boolean;
  send(tokens: string[], message: PushMessage): Promise<PushSendResult>;
}

export const PUSH_SENDER = Symbol("PUSH_SENDER");

/** Используется, когда FCM не настроен: ничего не отправляет. */
export class DisabledPushSender implements PushSender {
  readonly enabled = false;

  async send(): Promise<PushSendResult> {
    return { invalidTokens: [] };
  }
}
