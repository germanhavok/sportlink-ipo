import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "../users/user.entity";

export enum NotificationType {
  EventReminder24h = "event_reminder_24h",
  EventReminder1h = "event_reminder_1h",
  PostPublished = "post_published",
  PostHidden = "post_hidden",
  ApplicationReceived = "application_received",
  ParticipationConfirmed = "participation_confirmed",
  ParticipationRejected = "participation_rejected",
  ParticipationRemoved = "participation_removed",
  EventChanged = "event_changed",
  EventCancelled = "event_cancelled",
  EventModerated = "event_moderated",
  CommentReply = "comment_reply",
  InvitationReceived = "invitation_received",
  WaitlistPromoted = "waitlist_promoted",
  EventEditedByModerator = "event_edited_by_moderator",
  PublicProfileApproved = "public_profile_approved",
  PublicProfileHidden = "public_profile_hidden",
}

/** Хранит личное уведомление и момент его прочтения. */
@Entity("notifications")
@Index("notifications_user_created_idx", ["userId", "createdAt", "id"])
@Index("notifications_user_unread_idx", ["userId"], {
  where: "read_at IS NULL",
})
export class Notification {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "text" })
  type!: NotificationType;

  @Column({ type: "text", name: "dedup_key", nullable: true, unique: true })
  dedupKey: string | null = null;

  @Column({ type: "text" })
  title!: string;

  @Column({ type: "text" })
  body!: string;

  @Column({ type: "text", nullable: true })
  link!: string | null;

  @Column({ type: "jsonb", nullable: true })
  payload!: Record<string, unknown> | null;

  @Column({ type: "timestamptz", name: "read_at", nullable: true })
  readAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
