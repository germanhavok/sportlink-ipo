import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";
import { ActivityEvent } from "../events/activity-event.entity";
import { User } from "../users/user.entity";
import { ParticipationStatus } from "./participation-status.enum";

/** Хранит одну запись пользователя на мероприятие, включая повторные заявки и решение автора. */
@Entity("event_participations")
@Unique("event_participations_event_user_key", ["eventId", "userId"])
export class EventParticipation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "event_id" })
  eventId!: number;

  @ManyToOne(() => ActivityEvent, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "event_id" })
  event!: ActivityEvent;

  @Column({ type: "int", name: "user_id" })
  userId!: number;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "text" })
  status!: ParticipationStatus;

  @Column({ type: "int", name: "team_id", nullable: true })
  teamId!: number | null;

  @Column({ type: "int", name: "role_slot_id", nullable: true })
  roleSlotId!: number | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  message!: string | null;

  @Column({ type: "varchar", length: 500, nullable: true })
  answer!: string | null;

  @Column({
    type: "varchar",
    length: 500,
    name: "decision_reason",
    nullable: true,
  })
  decisionReason!: string | null;

  @Column({ type: "int", name: "decided_by_user_id", nullable: true })
  decidedByUserId!: number | null;

  @ManyToOne(() => User, { onDelete: "RESTRICT", nullable: true })
  @JoinColumn({ name: "decided_by_user_id" })
  decidedBy!: User | null;

  @Column({ type: "timestamptz", name: "decided_at", nullable: true })
  decidedAt!: Date | null;

  @Column({ type: "int", name: "invite_id", nullable: true })
  inviteId!: number | null;

  @Column({ type: "boolean", name: "first_time", default: false })
  firstTime!: boolean;

  @Column({ type: "boolean", name: "meet_request", default: false })
  meetRequest!: boolean;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
