import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { ActivityEvent } from "./activity-event.entity";
import { User } from "../users/user.entity";

/** Хранит сторону игры или команду участников в пределах одной встречи. */
@Entity("event_teams")
export class EventTeam {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ type: "int", name: "event_id" }) eventId!: number;
  @ManyToOne(() => ActivityEvent, { onDelete: "CASCADE" })
  @JoinColumn({ name: "event_id" })
  event!: ActivityEvent;
  @Column({ type: "text" }) name!: string;
  @Column({ type: "int", nullable: true }) capacity!: number | null;
  @Column({ type: "int", name: "captain_user_id", nullable: true })
  captainUserId!: number | null;
  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "captain_user_id" })
  captain!: User | null;
  @Column({ type: "jsonb", name: "looking_for", default: () => "'[]'::jsonb" })
  lookingFor!: string[];
  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;
}

/** Хранит квоту роли на мероприятие или на отдельную сторону игры. */
@Entity("event_role_slots")
export class EventRoleSlot {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ type: "int", name: "event_id" }) eventId!: number;
  @ManyToOne(() => ActivityEvent, { onDelete: "CASCADE" })
  @JoinColumn({ name: "event_id" })
  event!: ActivityEvent;
  @Column({ type: "int", name: "team_id", nullable: true }) teamId!:
    number | null;
  @ManyToOne(() => EventTeam, { nullable: true, onDelete: "CASCADE" })
  @JoinColumn({ name: "team_id" })
  team!: EventTeam | null;
  @Column({ type: "text" }) code!: string;
  @Column({ type: "text" }) name!: string;
  @Column({ type: "int" }) capacity!: number;
}
