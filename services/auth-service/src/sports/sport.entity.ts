import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from "typeorm";
import { ActivityFormat } from "../events/activity-format";
import { SportTemplate } from "./sport-template";

/**
 * Хранит справочник и свои варианты с уникальностью имени внутри каждого типа.
 * `isAdminDefined` отделяет официальный справочник от предложений пользователей.
 */
@Entity("sports")
export class Sport {
  @Column(() => SportTemplate, { prefix: false })
  template?: SportTemplate;
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "text" })
  name!: string;

  @Column({ type: "text", name: "normalized_name" })
  normalizedName!: string;

  @Column({ type: "boolean", name: "is_system", default: false })
  isSystem!: boolean;

  @Column({ type: "boolean", name: "is_popular", default: false })
  isPopular!: boolean;

  @Column({ type: "boolean", name: "is_admin_defined", default: false })
  isAdminDefined!: boolean;

  @Column({ type: "int", name: "created_by_user_id", nullable: true })
  createdByUserId!: number | null;

  @Column({
    type: "text",
    name: "default_format",
    default: ActivityFormat.OpenGroup,
  })
  defaultFormat!: ActivityFormat;

  @Column({ type: "int", default: 1 })
  version!: number;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
