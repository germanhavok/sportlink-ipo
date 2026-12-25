import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";
import { User } from "../users/user.entity";
import { ActivityEvent } from "../events/activity-event.entity";

export enum FeaturedStatus {
  None = "none",
  Pending = "pending",
  Approved = "approved",
  Hidden = "hidden",
}

/** Хранит независимые согласия на публикацию, текст и фотографию участника. */
@Entity("user_public_profiles")
export class UserPublicProfile {
  @PrimaryColumn({ type: "int", name: "user_id" })
  userId!: number;

  @OneToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "boolean", name: "is_public", default: false })
  isPublic!: boolean;

  @Column({ type: "boolean", name: "featured_opt_in", default: false })
  featuredOptIn!: boolean;

  @Column({ type: "boolean", name: "show_upcoming", default: false })
  showUpcoming!: boolean;

  @Column({ type: "varchar", length: 300, default: "" })
  bio!: string;

  @Column({ type: "varchar", length: 200, default: "" })
  quote!: string;

  @Column({ type: "bytea", nullable: true, select: false })
  photo!: Buffer | null;

  @Column({ type: "text", name: "photo_mime", nullable: true })
  photoMime!: string | null;

  @Column({ type: "int", name: "photo_event_id", nullable: true })
  photoEventId!: number | null;

  @ManyToOne(() => ActivityEvent, { onDelete: "RESTRICT", nullable: true })
  @JoinColumn({ name: "photo_event_id" })
  photoEvent!: ActivityEvent | null;

  @Column({
    type: "text",
    name: "featured_status",
    default: FeaturedStatus.None,
  })
  featuredStatus!: FeaturedStatus;

  @Column({ type: "text", name: "moderation_reason", nullable: true })
  moderationReason!: string | null;

  @Column({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
