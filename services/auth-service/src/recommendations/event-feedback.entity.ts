import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { ActivityEvent } from "../events/activity-event.entity";
import { User } from "../users/user.entity";
import { FeedbackReason, FeedbackType } from "./feedback.enums";

/**
 * Отзыв участника о мероприятии: «Не подходит» с причиной или оценка после
 * мероприятия. Повторный отзыв того же типа заменяет прежний.
 */
@Entity("event_feedback")
@Unique("event_feedback_user_event_type_key", ["userId", "eventId", "type"])
@Index("event_feedback_user_created_idx", ["userId", "createdAt"])
export class EventFeedback {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "int", name: "event_id" })
  eventId!: number;

  @ManyToOne(() => ActivityEvent, { onDelete: "CASCADE" })
  @JoinColumn({ name: "event_id" })
  event!: ActivityEvent;

  @Column({ type: "text" })
  type!: FeedbackType;

  @Column({ type: "text", nullable: true })
  reason!: FeedbackReason | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
