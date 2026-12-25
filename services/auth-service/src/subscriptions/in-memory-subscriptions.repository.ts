import { DEFAULT_LIMIT } from "../common/pagination";
import {
  Notification,
  NotificationType,
} from "../notifications/notification.entity";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { toPostDto } from "../social/social-projection";
import { AuthorDto, PostDto, PostsQueryDto } from "../social/social.dto";
import { SubscriptionsRepository } from "../social/social.repository";
import { AuthorSubscription } from "../social/subscription.entity";
import { UserRole } from "../users/user-role.enum";
import { postNotification } from "./post-notification";
import {
  SubscribedAuthorDto,
  unavailableSubscribedAuthor,
} from "./subscriptions.dto";

export interface SubscriptionsStore {
  posts: AuthorPost[];
  subscriptions: AuthorSubscription[];
  users: { id: number; role: UserRole; name: string }[];
  userProfiles: { userId: number; isPublic?: boolean }[];
  organizations: {
    id: number;
    accountId: number;
    name: string;
    status: OrganizationStatus;
  }[];
  notifications: Notification[];
  notificationSequence: number;
}

export class InMemorySubscriptionsRepository implements SubscriptionsRepository {
  constructor(private readonly state: () => SubscriptionsStore) {}

  async listFollowing(
    followerId: number,
    query: PostsQueryDto,
  ): Promise<SubscribedAuthorDto[]> {
    return this.state()
      .subscriptions.filter(
        (s) =>
          s.followerUserId === followerId &&
          (query.beforeId === undefined || s.authorUserId < query.beforeId),
      )
      .sort((a, b) => b.authorUserId - a.authorUserId)
      .slice(0, (query.limit ?? DEFAULT_LIMIT) + 1)
      .map((s) => {
        const author = this.publicAuthor(s.authorUserId);
        return author
          ? { ...author, available: true }
          : unavailableSubscribedAuthor(s.authorUserId);
      });
  }

  async isSubscribed(followerId: number, authorId: number): Promise<boolean> {
    return this.state().subscriptions.some(
      (s) => s.followerUserId === followerId && s.authorUserId === authorId,
    );
  }

  async follow(followerId: number, authorId: number, at: Date): Promise<void> {
    if (
      !this.state().subscriptions.some(
        (s) => s.followerUserId === followerId && s.authorUserId === authorId,
      )
    ) {
      this.state().subscriptions.push({
        followerUserId: followerId,
        authorUserId: authorId,
        createdAt: new Date(at),
      });
    }
  }

  async unfollow(followerId: number, authorId: number): Promise<void> {
    this.state().subscriptions = this.state().subscriptions.filter(
      (s) => s.followerUserId !== followerId || s.authorUserId !== authorId,
    );
  }

  async feed(followerId: number, query: PostsQueryDto): Promise<PostDto[]> {
    const authors = new Set(
      this.state()
        .subscriptions.filter((s) => s.followerUserId === followerId)
        .map((s) => s.authorUserId),
    );
    return this.state()
      .posts.filter(
        (post) =>
          authors.has(post.authorUserId) &&
          post.status === PostStatus.Published &&
          (query.beforeId === undefined || post.id < query.beforeId),
      )
      .sort((a, b) => b.id - a.id)
      .flatMap((post) => {
        const author = this.publicAuthor(post.authorUserId);
        return author ? [toPostDto(post, author)] : [];
      })
      .slice(0, (query.limit ?? DEFAULT_LIMIT) + 1);
  }

  async notifyFollowers(post: AuthorPost, author: AuthorDto): Promise<void> {
    const state = this.state();
    const notification = postNotification(post, author);
    for (const subscription of state.subscriptions) {
      if (subscription.authorUserId !== post.authorUserId) continue;
      state.notifications.push(
        Object.assign(new Notification(), {
          ...structuredClone(notification),
          id: ++state.notificationSequence,
          userId: subscription.followerUserId,
          type: NotificationType.PostPublished,
          readAt: null,
          createdAt: new Date(post.createdAt),
        }),
      );
    }
  }

  private publicAuthor(id: number): AuthorDto | null {
    const state = this.state();
    const user = state.users.find((u) => u.id === id);
    if (
      user?.role === UserRole.User &&
      state.userProfiles.some((p) => p.userId === id && p.isPublic)
    ) {
      return {
        id,
        name: user.name,
        kind: "user",
        organizationId: null,
        profileUrl: `/people/${id}`,
      };
    }
    const organization = state.organizations.find(
      (o) => o.accountId === id && o.status === OrganizationStatus.Approved,
    );
    if (user?.role === UserRole.Organization && organization) {
      return {
        id,
        name: organization.name,
        kind: "organization",
        organizationId: organization.id,
        profileUrl: `/organizations/${organization.id}`,
      };
    }
    return null;
  }
}
