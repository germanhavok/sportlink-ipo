import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { ActivityEvent } from "../events/activity-event.entity";
import { User } from "../users/user.entity";

export enum CommentStatus {
  Visible = "visible",
  Hidden = "hidden",
}

/** Хранит вопрос или ответ первого уровня с независимой модерацией и мягким удалением. */
@Entity("event_comments")
export class EventComment {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ type: "int", name: "event_id" }) eventId!: number;
  @ManyToOne(() => ActivityEvent, { onDelete: "CASCADE" })
  @JoinColumn({ name: "event_id" })
  event!: ActivityEvent;
  @Column({ type: "int", name: "author_user_id" }) authorUserId!: number;
  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "author_user_id" })
  author!: User | null;
  @Column({ type: "int", name: "parent_id", nullable: true }) parentId!:
    number | null;
  @ManyToOne(() => EventComment, { onDelete: "RESTRICT", nullable: true })
  @JoinColumn({ name: "parent_id" })
  parent!: EventComment | null;
  @Column({ type: "text" }) body!: string;
  @Column({ type: "text", default: CommentStatus.Visible })
  status!: CommentStatus;
  @Column({ type: "text", name: "hidden_reason", nullable: true })
  hiddenReason!: string | null;
  @Column({ type: "int", name: "hidden_by_user_id", nullable: true })
  hiddenByUserId!: number | null;
  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "hidden_by_user_id" })
  hiddenBy!: User | null;
  @Column({ type: "timestamptz", name: "hidden_at", nullable: true })
  hiddenAt!: Date | null;
  @Column({ type: "timestamptz", name: "deleted_at", nullable: true })
  deletedAt!: Date | null;
  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
