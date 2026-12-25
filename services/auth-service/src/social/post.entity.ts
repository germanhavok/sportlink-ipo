import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

export enum PostStatus {
  Published = "published",
  Hidden = "hidden",
  Deleted = "deleted",
}

/** Фото хранится вместе с постом, никогда не раздаётся статически и не выбирается в списках. */
@Entity("posts")
export class AuthorPost {
  @PrimaryGeneratedColumn() id!: number;
  @Column({ type: "int", name: "author_user_id" }) authorUserId!: number;
  @Column({ type: "text", default: "" }) text!: string;
  @Column({ type: "bytea", nullable: true, select: false })
  photo!: Buffer | null;
  @Column({ type: "text", name: "photo_mime", nullable: true }) photoMime!:
    string | null;
  @Column({ type: "text", default: PostStatus.Published }) status!: PostStatus;
  @Column({ type: "text", name: "hidden_reason", nullable: true })
  hiddenReason!: string | null;
  @Column({ type: "int", name: "hidden_by_user_id", nullable: true })
  hiddenByUserId!: number | null;
  @Column({ type: "timestamptz", name: "hidden_at", nullable: true })
  hiddenAt!: Date | null;
  @Column({ type: "timestamptz", name: "deleted_at", nullable: true })
  deletedAt!: Date | null;
  @Column({ type: "timestamptz", name: "created_at" }) createdAt!: Date;
}
