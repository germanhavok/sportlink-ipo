import { EntityManager, In, Not, Repository } from "typeorm";
import { AuthSession } from "../auth/auth-session.entity";
import { PushToken } from "./push-token.entity";
import {
  PushTokensRepository,
  SessionPushToken,
} from "./push-tokens.repository";

/** Хранит пуш-токены сессий в PostgreSQL. */
export class TypeOrmPushTokensRepository implements PushTokensRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository(): Repository<PushToken> {
    return this.manager.getRepository(PushToken);
  }

  findBySession(sessionId: string): Promise<PushToken | null> {
    return this.repository.findOneBy({ sessionId });
  }

  async upsert(data: SessionPushToken, at: Date): Promise<void> {
    await this.repository.delete({
      token: data.token,
      sessionId: Not(data.sessionId),
    });
    await this.repository
      .createQueryBuilder()
      .insert()
      .values({
        sessionId: data.sessionId,
        userId: data.userId,
        token: data.token,
        createdAt: at,
        updatedAt: at,
      })
      .orUpdate(["user_id", "token", "updated_at"], ["session_id"])
      .execute();
  }

  async deleteBySession(sessionId: string): Promise<void> {
    await this.repository.delete({ sessionId });
  }

  async deleteTokens(tokens: string[]): Promise<void> {
    if (tokens.length) await this.repository.delete({ token: In(tokens) });
  }

  async findActiveTokens(userIds: number[], now: Date): Promise<string[]> {
    if (!userIds.length) return [];
    const rows = await this.repository
      .createQueryBuilder("push")
      .innerJoin(
        AuthSession,
        "session",
        "session.id = push.session_id AND session.user_id = push.user_id",
      )
      .select("push.token", "token")
      .where("push.user_id IN (:...userIds)", { userIds })
      .andWhere("session.revoked_at IS NULL")
      .andWhere("session.expires_at > :now", { now })
      .getRawMany<{ token: string }>();
    return rows.map((row) => row.token);
  }
}
