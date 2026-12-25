import { EntityManager } from "typeorm";
import { ApiException } from "../common/api-exception";
import { Page, PageRequest, pageOffset } from "../common/pagination";
import { Organization } from "../organizations/organization.entity";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { AdminPostDto } from "../social/social.dto";
import { PostModerationRepository } from "../social/social.repository";
import { User } from "../users/user.entity";
import { UserRole } from "../users/user-role.enum";
import { moderationAuthor, toAdminPostDto } from "./post-moderation.projection";

interface ModerationRow {
  id: number;
  authorUserId: number;
  text: string;
  photoMime: string | null;
  status: PostStatus;
  hiddenReason: string | null;
  hiddenAt: Date | null;
  createdAt: Date;
  authorName: string | null;
  authorRole: UserRole | null;
  organizationId: number | null;
  organizationName: string | null;
}

export class TypeOrmPostModerationRepository implements PostModerationRepository {
  constructor(private readonly manager: EntityManager) {}

  /** Две выборки на страницу, фото не загружается, авторы соединены в SQL. */
  async list(page: PageRequest): Promise<Page<AdminPostDto>> {
    return this.manager.transaction("REPEATABLE READ", async (manager) => {
      const query = manager
        .getRepository(AuthorPost)
        .createQueryBuilder("post")
        .leftJoin(User, "author", "author.id = post.authorUserId")
        .leftJoin(
          Organization,
          "organization",
          "organization.accountId = post.authorUserId",
        )
        .where("post.status IN (:...statuses)", {
          statuses: [PostStatus.Published, PostStatus.Hidden],
        })
        .andWhere("post.deletedAt IS NULL");
      const total = await query.getCount();
      const rows = await query
        .select("post.id", "id")
        .addSelect("post.authorUserId", "authorUserId")
        .addSelect("post.text", "text")
        .addSelect("post.photoMime", "photoMime")
        .addSelect("post.status", "status")
        .addSelect("post.hiddenReason", "hiddenReason")
        .addSelect("post.hiddenAt", "hiddenAt")
        .addSelect("post.createdAt", "createdAt")
        .addSelect("author.name", "authorName")
        .addSelect("author.role", "authorRole")
        .addSelect("organization.id", "organizationId")
        .addSelect("organization.name", "organizationName")
        .orderBy("post.createdAt", "DESC")
        .addOrderBy("post.id", "DESC")
        .offset(pageOffset(page))
        .limit(page.limit)
        .getRawMany<ModerationRow>();
      return {
        total,
        items: rows.map((row) =>
          toAdminPostDto(
            {
              ...row,
              photo: null,
              deletedAt: null,
              hiddenByUserId: null,
              createdAt: new Date(row.createdAt),
              hiddenAt: row.hiddenAt ? new Date(row.hiddenAt) : null,
            },
            moderationAuthor(
              row.authorUserId,
              row.authorRole
                ? {
                    name: row.authorName ?? "Удалённый пользователь",
                    role: row.authorRole,
                  }
                : null,
              row.organizationId !== null
                ? { id: row.organizationId, name: row.organizationName! }
                : null,
            ),
          ),
        ),
      };
    });
  }

  /** Вызывается в общей транзакции: блокировка защищает от двойного уведомления и удаления. */
  async hide(
    id: number,
    moderatorId: number,
    reason: string,
    at: Date,
  ): Promise<AuthorPost> {
    const repository = this.manager.getRepository(AuthorPost);
    const post = await repository.findOne({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
    if (!post || post.status === PostStatus.Deleted || post.deletedAt)
      throw ApiException.notFound("Пост не найден");
    if (post.status === PostStatus.Hidden)
      throw ApiException.conflict("Пост уже скрыт");
    const patch = {
      status: PostStatus.Hidden,
      hiddenReason: reason,
      hiddenByUserId: moderatorId,
      hiddenAt: at,
    };
    await repository.update(id, patch);
    return Object.assign(post, patch);
  }
}
