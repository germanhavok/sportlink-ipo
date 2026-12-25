import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { DEFAULT_LIMIT } from "../common/pagination";
import { AuthorsService } from "../social/authors.service";
import {
  PostPageDto,
  PostsQueryDto,
  SubscriptionDto,
} from "../social/social.dto";
import {
  SUBSCRIPTIONS_REPOSITORY,
  SubscriptionsRepository,
} from "../social/social.repository";
import { UserRole } from "../users/user-role.enum";
import { SubscribedAuthorPageDto } from "./subscriptions.dto";

@Injectable()
export class SubscriptionsService {
  constructor(
    @Inject(SUBSCRIPTIONS_REPOSITORY)
    private readonly subscriptions: SubscriptionsRepository,
    private readonly authors: AuthorsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async status(
    authorId: number,
    actor: AuthenticatedUser,
  ): Promise<SubscriptionDto> {
    return {
      subscribed: await this.subscriptions.isSubscribed(actor.id, authorId),
    };
  }

  async listFollowing(
    query: PostsQueryDto,
    actor: AuthenticatedUser,
  ): Promise<SubscribedAuthorPageDto> {
    this.requireUser(actor);
    const limit = query.limit ?? DEFAULT_LIMIT;
    const rows = await this.subscriptions.listFollowing(actor.id, {
      ...query,
      limit,
    });
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async follow(
    authorId: number,
    actor: AuthenticatedUser,
  ): Promise<SubscriptionDto> {
    this.requireUser(actor);
    if (authorId === actor.id)
      throw ApiException.badRequest("Нельзя подписаться на себя");
    await this.authors.findPublic(authorId);
    await this.subscriptions.follow(actor.id, authorId, this.clock.now());
    return { subscribed: true };
  }

  /** Отписаться можно и от автора, который больше не публикует профиль. */
  async unfollow(authorId: number, actor: AuthenticatedUser): Promise<void> {
    this.requireUser(actor);
    await this.subscriptions.unfollow(actor.id, authorId);
  }

  async feed(
    query: PostsQueryDto,
    actor: AuthenticatedUser,
  ): Promise<PostPageDto> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const rows = await this.subscriptions.feed(actor.id, { ...query, limit });
    const items = rows.slice(0, limit);
    return {
      items,
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  private requireUser(actor: AuthenticatedUser): void {
    if (actor.role !== UserRole.User)
      throw ApiException.forbidden("Подписываться могут только пользователи");
  }
}
