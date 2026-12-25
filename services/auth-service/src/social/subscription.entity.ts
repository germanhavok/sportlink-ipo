import { Column, Entity, PrimaryColumn } from "typeorm";
@Entity("author_subscriptions")
export class AuthorSubscription {
  @PrimaryColumn({ type: "int", name: "follower_user_id" })
  followerUserId!: number;
  @PrimaryColumn({ type: "int", name: "author_user_id" }) authorUserId!: number;
  @Column({ type: "timestamptz", name: "created_at" }) createdAt!: Date;
}
