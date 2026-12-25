import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { toPageRequest } from "../common/pagination";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import {
  NOTIFICATIONS_PORT,
  NotificationsPort,
} from "../notifications/notifications.port";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";
import {
  AdminPostDto,
  AdminPostPageDto,
  AdminPostsQueryDto,
} from "../social/social.dto";
import {
  POST_MODERATION_REPOSITORY,
  PostModerationRepository,
} from "../social/social.repository";
import { UserRole } from "../users/user-role.enum";
import { moderationAuthor, toAdminPostDto } from "./post-moderation.projection";

@Injectable()
export class PostModerationService {
  constructor(
    @Inject(POST_MODERATION_REPOSITORY)
    private readonly moderation: PostModerationRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(NOTIFICATIONS_PORT)
    private readonly notifications: NotificationsPort,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async list(
    query: AdminPostsQueryDto,
    actor: AuthenticatedUser,
  ): Promise<AdminPostPageDto> {
    this.requireAdmin(actor);
    const page = toPageRequest(query);
    return { ...(await this.moderation.list(page)), ...page };
  }

  async hide(
    id: number,
    reason: string,
    actor: AuthenticatedUser,
  ): Promise<AdminPostDto> {
    this.requireAdmin(actor);
    const normalized = typeof reason === "string" ? reason.trim() : "";
    if (normalized.length < 5 || normalized.length > 1000)
      throw ApiException.badRequest(
        "Укажите причину скрытия от 5 до 1000 символов",
      );
    return this.transactions.run(async (tx) => {
      const post = await tx.postModeration.hide(
        id,
        actor.id,
        normalized,
        this.clock.now(),
      );
      const user = await tx.users.findById(post.authorUserId);
      const organization =
        user?.role === UserRole.Organization
          ? await tx.organizations.findByAccountId(user.id)
          : null;
      const author = moderationAuthor(post.authorUserId, user, organization);
      await this.notifications.notify(tx, {
        userIds: [post.authorUserId],
        type: NotificationType.PostHidden,
        ...notificationText(NotificationType.PostHidden, {
          eventTitle: "",
          reason: normalized,
        }),
        link: author.profileUrl,
        payload: {
          postId: post.id,
          reason: normalized,
          authorUserId: post.authorUserId,
        },
      });
      return toAdminPostDto(post, author);
    });
  }

  private requireAdmin(actor: AuthenticatedUser): void {
    if (actor.role !== UserRole.Admin)
      throw ApiException.forbidden("Скрывать посты может только администратор");
  }
}
