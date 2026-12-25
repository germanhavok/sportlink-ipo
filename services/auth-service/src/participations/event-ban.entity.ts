import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";
import { ActivityEvent } from "../events/activity-event.entity";
import { User } from "../users/user.entity";

/** Ограничивает запись пользователя только на одно мероприятие. */
@Entity("event_bans")
export class EventBan {
  @PrimaryColumn({ type: "int", name: "event_id" })
  eventId!: number;

  @ManyToOne(() => ActivityEvent, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "event_id" })
  event!: ActivityEvent;

  @PrimaryColumn({ type: "int", name: "user_id" })
  userId!: number;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "varchar", length: 500, nullable: true })
  reason!: string | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}
