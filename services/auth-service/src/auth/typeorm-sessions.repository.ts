import { EntityManager, IsNull, Repository } from "typeorm";
import { AuthSession } from "./auth-session.entity";
import { NewAuthSession, SessionsRepository } from "./sessions.repository";

/**
 * Реализация `SessionsRepository` на TypeORM. Повторный отзыв сессии не
 * меняет исходное время отзыва.
 */
export class TypeOrmSessionsRepository implements SessionsRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository(): Repository<AuthSession> {
    return this.manager.getRepository(AuthSession);
  }

  create(data: NewAuthSession): Promise<AuthSession> {
    return this.repository.save(
      this.repository.create({
        id: data.id,
        userId: data.userId,
        createdAt: data.createdAt,
        lastUsedAt: data.createdAt,
        expiresAt: data.expiresAt,
        revokedAt: null,
      }),
    );
  }

  findById(id: string): Promise<AuthSession | null> {
    return this.repository.findOneBy({ id });
  }

  async markUsed(id: string, usedAt: Date, expiresAt: Date): Promise<void> {
    await this.repository.update({ id }, { lastUsedAt: usedAt, expiresAt });
  }

  async revoke(id: string, revokedAt: Date): Promise<void> {
    await this.repository.update({ id, revokedAt: IsNull() }, { revokedAt });
  }
}
