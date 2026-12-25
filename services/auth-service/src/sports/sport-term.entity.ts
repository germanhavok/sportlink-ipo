import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Терминология официального вида спорта. */
@Entity("sport_terms")
export class SportTerm {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "int", name: "sport_id" })
  sportId!: number;

  @Column({ type: "text" })
  name!: string;

  @Column({ type: "text" })
  text!: string;

  @Column({ type: "int", name: "sort_order" })
  sortOrder!: number;
}
