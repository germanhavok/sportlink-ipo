import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from "typeorm";

/**
 * Пуш-токен FCM, зарегистрированный браузером в рамках сессии входа. У
 * сессии не больше одного токена, а токен принадлежит только одной сессии:
 * выход, удаление сессии или аккаунта отключают доставку на этот браузер.
 */
@Entity("push_tokens")
@Index("push_tokens_user_idx", ["userId"])
export class PushToken {
  @PrimaryColumn({ type: "uuid", name: "session_id" })
  sessionId!: string;

  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @Column({ type: "text", unique: true })
  token!: string;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @Column({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
