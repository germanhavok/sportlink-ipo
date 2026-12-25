import { ApiException } from "../common/api-exception";
import { Page, PageRequest, pageOffset } from "../common/pagination";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { AdminPostDto } from "../social/social.dto";
import { PostModerationRepository } from "../social/social.repository";
import { UserRole } from "../users/user-role.enum";
import { moderationAuthor, toAdminPostDto } from "./post-moderation.projection";

export interface PostModerationState {
  posts: AuthorPost[];
  users: { id: number; name: string; role: UserRole }[];
  organizations: { id: number; accountId: number; name: string }[];
}

export class InMemoryPostModerationRepository implements PostModerationRepository {
  constructor(private readonly getState: () => PostModerationState) {}

  async list(page: PageRequest): Promise<Page<AdminPostDto>> {
    const state = this.getState();
    const posts = state.posts
      .filter((post) => post.status !== PostStatus.Deleted && !post.deletedAt)
      .sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
      );
    const users = new Map(state.users.map((user) => [user.id, user]));
    const organizations = new Map(
      state.organizations.map((organization) => [
        organization.accountId,
        organization,
      ]),
    );
    return {
      total: posts.length,
      items: posts
        .slice(pageOffset(page), pageOffset(page) + page.limit)
        .map((post) =>
          toAdminPostDto(
            post,
            moderationAuthor(
              post.authorUserId,
              users.get(post.authorUserId),
              organizations.get(post.authorUserId),
            ),
          ),
        ),
    };
  }

  async hide(
    id: number,
    moderatorId: number,
    reason: string,
    at: Date,
  ): Promise<AuthorPost> {
    const post = this.getState().posts.find((item) => item.id === id);
    if (!post || post.status === PostStatus.Deleted || post.deletedAt)
      throw ApiException.notFound("Пост не найден");
    if (post.status === PostStatus.Hidden)
      throw ApiException.conflict("Пост уже скрыт");
    Object.assign(post, {
      status: PostStatus.Hidden,
      hiddenReason: reason,
      hiddenByUserId: moderatorId,
      hiddenAt: at,
    });
    return { ...post, photo: null };
  }
}
