import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";

/** Хранит ограниченную по сроку и числу использований ссылку на мероприятие. */
@Entity("event_invites")
export class EventInvite {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ name: "event_id", type: "integer" }) eventId!: number;
  @Index({ unique: true })
  @Column({ type: "text" })
  token!: string;
  @Column({ type: "text", nullable: true }) label!: string | null;
  @Column({ name: "team_id", type: "integer", nullable: true }) teamId!:
    number | null;
  @Column({ name: "role_slot_id", type: "integer", nullable: true })
  roleSlotId!: number | null;
  @Column({ name: "max_uses", type: "integer", default: 1 }) maxUses!: number;
  @Column({ name: "used_count", type: "integer", default: 0 })
  usedCount!: number;
  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt!: Date | null;
  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;
  @Column({ name: "created_by_user_id", type: "integer" })
  createdByUserId!: number;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
