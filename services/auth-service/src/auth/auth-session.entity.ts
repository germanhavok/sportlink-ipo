import { Column, CreateDateColumn, Entity, PrimaryColumn } from "typeorm";

/**
 * Сессия входа. Создаётся при регистрации и логине, продлевается при
 * обновлении токенов и отзывается при выходе. Токены несут её `id` в claim
 * `sid`, поэтому отзыв сессии делает недействительными все её токены.
 */
@Entity("auth_sessions")
export class AuthSession {
  @PrimaryColumn({ type: "uuid" })
  id!: string;

  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @Column({ type: "timestamptz", name: "last_used_at" })
  lastUsedAt!: Date;

  @Column({ type: "timestamptz", name: "expires_at" })
  expiresAt!: Date;

  @Column({ type: "timestamptz", name: "revoked_at", nullable: true })
  revokedAt!: Date | null;
}
