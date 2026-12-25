import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Sport } from "../sports/sport.entity";
import { User } from "../users/user.entity";
import { OrganizationStatus } from "./organization-status.enum";

/**
 * Профиль организации, привязанный 1:1 к аккаунту с ролью `organization`,
 * со статусом допуска и видами спорта (таблица `organization_sports`).
 */
@Entity("organizations")
export class Organization {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "account_id", unique: true })
  accountId!: number;

  @OneToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "account_id" })
  account!: User;

  @Column({ type: "text" })
  name!: string;

  @Column({ type: "text" })
  description!: string;

  @Column({ type: "text", nullable: true })
  city!: string | null;

  @Column({ type: "text", name: "contact_email", nullable: true })
  contactEmail!: string | null;

  @Column({ type: "text", name: "contact_phone", nullable: true })
  contactPhone!: string | null;

  @Column({ type: "text", nullable: true })
  website!: string | null;

  @Column({ type: "text", default: OrganizationStatus.Pending })
  status!: OrganizationStatus;

  @Column({ type: "text", name: "rejection_reason", nullable: true })
  rejectionReason!: string | null;

  @Column({ type: "int", name: "reviewed_by_user_id", nullable: true })
  reviewedByUserId!: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "reviewed_by_user_id" })
  reviewedBy!: User | null;

  @Column({ type: "timestamptz", name: "reviewed_at", nullable: true })
  reviewedAt!: Date | null;

  @CreateDateColumn({ type: "timestamptz", name: "created_at" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz", name: "updated_at" })
  updatedAt!: Date;

  @ManyToMany(() => Sport)
  @JoinTable({
    name: "organization_sports",
    joinColumn: { name: "organization_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "sport_id", referencedColumnName: "id" },
  })
  sports!: Sport[];
}
