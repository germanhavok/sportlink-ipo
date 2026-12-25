import { AuthSession } from "./auth-session.entity";

export interface NewAuthSession {
  id: string;
  userId: number;
  createdAt: Date;
  expiresAt: Date;
}

export interface SessionsRepository {
  create(data: NewAuthSession): Promise<AuthSession>;
  findById(id: string): Promise<AuthSession | null>;
  markUsed(id: string, usedAt: Date, expiresAt: Date): Promise<void>;
  revoke(id: string, revokedAt: Date): Promise<void>;
}

export const SESSIONS_REPOSITORY = Symbol("SESSIONS_REPOSITORY");
