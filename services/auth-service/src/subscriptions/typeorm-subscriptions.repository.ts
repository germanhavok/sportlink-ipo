import { EntityManager } from "typeorm";
import { DEFAULT_LIMIT } from "../common/pagination";
import { NotificationType } from "../notifications/notification.entity";
import { AuthorPost } from "../social/post.entity";
import {
  PUBLIC_AUTHOR_SQL,
  PUBLIC_POST_SQL,
} from "../social/social-projection";
import { AuthorDto, PostDto, PostsQueryDto } from "../social/social.dto";
import { SubscriptionsRepository } from "../social/social.repository";
import { postNotification } from "./post-notification";
import {
  SubscribedAuthorDto,
  unavailableSubscribedAuthor,
} from "./subscriptions.dto";

interface FeedRow {
  id: number;
  text: string;
  photo_mime: string | null;
  created_at: Date;
  author_id: number;
  author_role: "user" | "organization";
  author_name: string;
  organization_id: number | null;
  organization_name: string | null;
}

export class TypeOrmSubscriptionsRepository implements SubscriptionsRepository {
  constructor(private readonly manager: EntityManager) {}

  async listFollowing(
    followerId: number,
    query: PostsQueryDto,
  ): Promise<SubscribedAuthorDto[]> {
    const rows: {
      id: number;
      available: boolean;
      name: string | null;
      role: "user" | "organization";
      organization_id: number | null;
    }[] = await this.manager.query(
      `SELECT subscription.author_user_id AS id,
              COALESCE(${PUBLIC_AUTHOR_SQL}, false) AS available,
              CASE WHEN ${PUBLIC_AUTHOR_SQL} THEN
                CASE WHEN author.role = 'organization' THEN organization.name ELSE author.name END
                ELSE NULL END AS name,
              CASE WHEN ${PUBLIC_AUTHOR_SQL} THEN author.role ELSE 'user' END AS role,
              CASE WHEN ${PUBLIC_AUTHOR_SQL} AND author.role = 'organization' THEN organization.id ELSE NULL END AS organization_id
       FROM author_subscriptions subscription
       JOIN users author ON author.id = subscription.author_user_id
       LEFT JOIN user_profiles profile ON profile.user_id = author.id
       LEFT JOIN organizations organization ON organization.account_id = author.id
       WHERE subscription.follower_user_id = $1
         AND ($2::integer IS NULL OR subscription.author_user_id < $2)
       ORDER BY subscription.author_user_id DESC LIMIT $3`,
      [followerId, query.beforeId ?? null, (query.limit ?? DEFAULT_LIMIT) + 1],
    );
    return rows.map((row) =>
      row.available
        ? {
            id: row.id,
            name: row.name!,
            kind: row.role,
            available: true,
            organizationId: row.organization_id,
            profileUrl:
              row.role === "organization"
                ? `/organizations/${row.organization_id}`
                : `/people/${row.id}`,
          }
        : unavailableSubscribedAuthor(row.id),
    );
  }

  async isSubscribed(followerId: number, authorId: number): Promise<boolean> {
    const rows: { subscribed: boolean }[] = await this.manager.query(
      `SELECT EXISTS (SELECT 1 FROM author_subscriptions
       WHERE follower_user_id = $1 AND author_user_id = $2) AS subscribed`,
      [followerId, authorId],
    );
    return rows[0].subscribed;
  }

  async follow(followerId: number, authorId: number, at: Date): Promise<void> {
    await this.manager.query(
      `INSERT INTO author_subscriptions (follower_user_id, author_user_id, created_at)
       VALUES ($1, $2, $3) ON CONFLICT (follower_user_id, author_user_id) DO NOTHING`,
      [followerId, authorId, at],
    );
  }

  async unfollow(followerId: number, authorId: number): Promise<void> {
    await this.manager.query(
      "DELETE FROM author_subscriptions WHERE follower_user_id = $1 AND author_user_id = $2",
      [followerId, authorId],
    );
  }

  /** Один запрос получает страницу и сведения об авторах; байты фото не выбираются. */
  async feed(followerId: number, query: PostsQueryDto): Promise<PostDto[]> {
    const rows: FeedRow[] = await this.manager.query(
      `SELECT post.id, post.text, post.photo_mime, post.created_at,
              author.id AS author_id, author.role AS author_role, author.name AS author_name,
              organization.id AS organization_id, organization.name AS organization_name
       FROM posts post
       JOIN author_subscriptions subscription ON subscription.author_user_id = post.author_user_id
       JOIN users author ON author.id = post.author_user_id
       LEFT JOIN user_profiles profile ON profile.user_id = author.id
       LEFT JOIN organizations organization ON organization.account_id = author.id
       WHERE subscription.follower_user_id = $1 AND ${PUBLIC_POST_SQL}
         AND ($2::integer IS NULL OR post.id < $2)
       ORDER BY post.id DESC LIMIT $3`,
      [followerId, query.beforeId ?? null, (query.limit ?? DEFAULT_LIMIT) + 1],
    );
    return rows.map((row) => ({
      id: row.id,
      text: row.text,
      photoUrl: row.photo_mime ? `/api/v1/posts/${row.id}/photo` : null,
      createdAt: new Date(row.created_at).toISOString(),
      author: {
        id: row.author_id,
        name:
          row.author_role === "organization"
            ? row.organization_name!
            : row.author_name,
        kind: row.author_role,
        organizationId:
          row.author_role === "organization" ? row.organization_id : null,
        profileUrl:
          row.author_role === "organization"
            ? `/organizations/${row.organization_id}`
            : `/people/${row.author_id}`,
      },
    }));
  }

  /** Выполняется тем же EntityManager, что и INSERT поста, без цикла запросов. */
  async notifyFollowers(post: AuthorPost, author: AuthorDto): Promise<void> {
    const notification = postNotification(post, author);
    await this.manager.query(
      `INSERT INTO notifications (user_id, type, title, body, link, payload, created_at)
       SELECT follower_user_id, $2, $3, $4, $5, $6::jsonb, $7
       FROM author_subscriptions WHERE author_user_id = $1`,
      [
        post.authorUserId,
        NotificationType.PostPublished,
        notification.title,
        notification.body,
        notification.link,
        JSON.stringify(notification.payload),
        post.createdAt,
      ],
    );
  }
}
