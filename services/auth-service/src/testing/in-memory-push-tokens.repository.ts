import { AuthSession } from "../auth/auth-session.entity";
import { PushToken } from "../push/push-token.entity";
import {
  PushTokensRepository,
  SessionPushToken,
} from "../push/push-tokens.repository";

export interface PushTokensStore {
  pushTokens: PushToken[];
  sessions: AuthSession[];
}

/** Повторяет уникальность токена и фильтр активных сессий PostgreSQL. */
export class InMemoryPushTokensRepository implements PushTokensRepository {
  constructor(private readonly state: () => PushTokensStore) {}

  async findBySession(sessionId: string): Promise<PushToken | null> {
    const found = this.state().pushTokens.find(
      (item) => item.sessionId === sessionId,
    );
    return found ? structuredClone(found) : null;
  }

  async upsert(data: SessionPushToken, at: Date): Promise<void> {
    const state = this.state();
    state.pushTokens = state.pushTokens.filter(
      (item) => item.token !== data.token || item.sessionId === data.sessionId,
    );
    const existing = state.pushTokens.find(
      (item) => item.sessionId === data.sessionId,
    );
    if (existing) {
      existing.userId = data.userId;
      existing.token = data.token;
      existing.updatedAt = at;
    } else {
      state.pushTokens.push({ ...data, createdAt: at, updatedAt: at });
    }
  }

  async deleteBySession(sessionId: string): Promise<void> {
    const state = this.state();
    state.pushTokens = state.pushTokens.filter(
      (item) => item.sessionId !== sessionId,
    );
  }

  async deleteTokens(tokens: string[]): Promise<void> {
    const state = this.state();
    state.pushTokens = state.pushTokens.filter(
      (item) => !tokens.includes(item.token),
    );
  }

  async findActiveTokens(userIds: number[], now: Date): Promise<string[]> {
    const state = this.state();
    return state.pushTokens
      .filter((item) => {
        const session = state.sessions.find((s) => s.id === item.sessionId);
        return (
          userIds.includes(item.userId) &&
          session?.userId === item.userId &&
          !session.revokedAt &&
          session.expiresAt.getTime() > now.getTime()
        );
      })
      .map((item) => item.token);
  }
}
