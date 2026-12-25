import { PushToken } from "./push-token.entity";

export interface SessionPushToken {
  sessionId: string;
  userId: number;
  token: string;
}

export interface PushTokensRepository {
  findBySession(sessionId: string): Promise<PushToken | null>;
  /**
   * Привязывает токен к сессии: заменяет прежний токен сессии и отвязывает
   * этот токен от других сессий, чтобы браузер получал пуши только текущего входа.
   */
  upsert(data: SessionPushToken, at: Date): Promise<void>;
  deleteBySession(sessionId: string): Promise<void>;
  deleteTokens(tokens: string[]): Promise<void>;
  /** Токены неотозванных и неистёкших на момент `now` сессий получателей. */
  findActiveTokens(userIds: number[], now: Date): Promise<string[]>;
}

export const PUSH_TOKENS_REPOSITORY = Symbol("PUSH_TOKENS_REPOSITORY");
