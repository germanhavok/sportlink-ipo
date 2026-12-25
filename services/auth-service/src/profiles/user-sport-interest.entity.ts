import { Column, Entity, PrimaryColumn } from "typeorm";
import { SkillLevel } from "./profile-enums";

/**
 * Интерес участника к официальному виду спорта: уровень (если известен) и
 * роли, кем он играет. Уровень хранится отдельно по каждому виду спорта.
 */
@Entity("user_sport_interests")
export class UserSportInterest {
  @PrimaryColumn({ type: "int", name: "user_id" })
  userId!: number;

  @PrimaryColumn({ type: "int", name: "sport_id" })
  sportId!: number;

  @Column({ type: "text", nullable: true })
  level!: SkillLevel | null;

  @Column({
    type: "jsonb",
    name: "role_codes",
    default: () => "'[]'::jsonb",
  })
  roleCodes!: string[];
}
