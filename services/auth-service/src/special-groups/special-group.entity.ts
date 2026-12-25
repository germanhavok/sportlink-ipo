import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("special_groups")
export class SpecialGroup {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ type: "varchar", length: 120 }) name!: string;
  @Column({ type: "varchar", length: 500, default: "" }) description!: string;
  @Column({ type: "int", name: "sort_order", default: 0 }) sortOrder!: number;
  @Column({ type: "boolean", name: "is_archived", default: false })
  isArchived!: boolean;
}
