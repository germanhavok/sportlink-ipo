import {
  OneToMany,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { SpecialGroup } from "../special-groups/special-group.entity";
import { Sport } from "../sports/sport.entity";
import { Organization } from "../organizations/organization.entity";
import { LocationType } from "./events.types";
import { User } from "../users/user.entity";
import {
  ActivityFormat,
  EventStatus,
  RegistrationMode,
} from "./activity-format";

import { SkillLevel } from "../profiles/profile-enums";
import { SportRole } from "../sports/sport-template";
import { EventTemplateSnapshot } from "./events.types";
import { EventTeam, EventRoleSlot } from "./event-composition.entity";

const coordinateTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

/** Хранит бесплатную опубликованную встречу, её место, организацию и причины отмены/модерации. */
@Entity("events")
export class ActivityEvent {
  @Column({ type: "int", name: "special_group_id", nullable: true })
  specialGroupId!: number | null;
  @ManyToOne(() => SpecialGroup, { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "special_group_id" })
  specialGroup!: SpecialGroup | null;

  @OneToMany(() => EventTeam, (team) => team.event)
  teams!: EventTeam[];
  @OneToMany(() => EventRoleSlot, (slot) => slot.event)
  roleSlots!: EventRoleSlot[];
  distanceKm?: number | null;

  @Column({ type: "int", name: "reminder_schedule_version", default: 1 })
  reminderScheduleVersion = 1;

  @Column({ type: "text", name: "level_min", nullable: true })
  levelMin!: SkillLevel | null;

  @Column({ type: "text", name: "level_max", nullable: true })
  levelMax!: SkillLevel | null;

  @Column({ type: "boolean", name: "beginner_friendly", default: true })
  beginnerFriendly!: boolean;

  @Column({ type: "jsonb", name: "equipment", default: () => "'[]'::jsonb" })
  equipment!: string[];

  @Column({ type: "jsonb", name: "roles", default: () => "'[]'::jsonb" })
  roles!: SportRole[];

  @Column({ type: "text", name: "application_question", nullable: true })
  applicationQuestion!: string | null;

  @Column({ type: "text", name: "prizes", nullable: true })
  prizes!: string | null;

  @Column({ type: "int", name: "team_count", nullable: true })
  teamCount!: number | null;

  @Column({ type: "int", name: "team_size", nullable: true })
  teamSize!: number | null;

  @Column({ type: "boolean", name: "waitlist_enabled", default: false })
  waitlistEnabled!: boolean;

  @Column({ type: "int", name: "series_source_event_id", nullable: true })
  seriesSourceEventId!: number | null;

  @Column({ type: "jsonb", name: "template_snapshot", nullable: true })
  templateSnapshot!: EventTemplateSnapshot | null;
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "sport_id" })
  sportId!: number;

  @ManyToOne(() => Sport, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "sport_id" })
  sport!: Sport;

  @Column({ type: "int", name: "organizer_user_id" })
  organizerUserId!: number;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "organizer_user_id" })
  organizer!: User;

  @Column({ type: "int", name: "organization_id", nullable: true })
  organizationId!: number | null;

  @ManyToOne(() => Organization, { onDelete: "RESTRICT", nullable: true })
  @JoinColumn({ name: "organization_id" })
  organization!: Organization | null;

  @Column({
    type: "text",
    name: "location_type",
    default: LocationType.Offline,
  })
  locationType!: LocationType;

  @Column({
    type: "numeric",
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: coordinateTransformer,
  })
  latitude!: number | null;

  @Column({
    type: "numeric",
    precision: 9,
    scale: 6,
    nullable: true,
    transformer: coordinateTransformer,
  })
  longitude!: number | null;

  @Column({ type: "text", name: "online_platform", nullable: true })
  onlinePlatform!: string | null;

  @Column({ type: "text", name: "private_info", nullable: true })
  privateInfo!: string | null;

  @Column({ type: "boolean", name: "allow_late_join", default: false })
  allowLateJoin!: boolean;

  @Column({ type: "text", name: "cancel_reason", nullable: true })
  cancelReason!: string | null;

  @Column({ type: "timestamptz", name: "cancelled_at", nullable: true })
  cancelledAt!: Date | null;

  @Column({ type: "text", name: "moderation_reason", nullable: true })
  moderationReason!: string | null;

  @Column({ type: "int", name: "moderated_by_user_id", nullable: true })
  moderatedByUserId!: number | null;

  @Column({ type: "timestamptz", name: "moderated_at", nullable: true })
  moderatedAt!: Date | null;

  @Column({ type: "text" })
  title!: string;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "text" })
  location!: string;

  @Column({ type: "text", default: "" })
  conditions!: string;

  @Column({ type: "text" })
  format!: ActivityFormat;

  @Column({ type: "text", name: "registration_mode" })
  registrationMode!: RegistrationMode;

  @Column({ type: "text", default: EventStatus.Published })
  status!: EventStatus;

  @Column({ type: "timestamptz", name: "starts_at" })
  startsAt!: Date;

  @Column({ type: "timestamptz", name: "ends_at", nullable: true })
  endsAt!: Date | null;

  @Column({ type: "int", name: "min_participants", nullable: true })
  minParticipants!: number | null;

  @Column({ type: "int", name: "max_participants", nullable: true })
  maxParticipants!: number | null;

  @Column({ type: "text", name: "skill_level", nullable: true })
  skillLevel!: string | null;

  @Column({ type: "text", name: "host_name", nullable: true })
  hostName!: string | null;

  @Column({ type: "int", name: "min_age", nullable: true })
  minAge!: number | null;

  @Column({ type: "int", name: "max_age", nullable: true })
  maxAge!: number | null;

  @Column({ type: "int", name: "price_minor", nullable: true })
  priceMinor!: number | null;

  @Column({ type: "text", nullable: true })
  currency!: string | null;

  @Column({ type: "int", default: 1 })
  version!: number;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;
}
