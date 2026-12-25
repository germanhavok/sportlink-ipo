import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { UserRole } from "./user-role.enum";

/**
 * Аккаунт платформы любой роли. Логин хранится в нижнем регистре. Колонка
 * `refresh_token_hash` остаётся в таблице от прежней схемы токенов, но в
 * сущность не входит и не используется.
 */
@Entity("users")
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "text", unique: true })
  login!: string;

  @Column({ type: "text" })
  name!: string;

  @Column({ type: "text", name: "password_hash" })
  passwordHash!: string;

  @Column({ type: "text", default: UserRole.User })
  role!: UserRole;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
