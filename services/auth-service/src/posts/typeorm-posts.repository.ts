import { EntityManager, SelectQueryBuilder } from "typeorm";
import { ApiException } from "../common/api-exception";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { PostDto, PostsQueryDto } from "../social/social.dto";
import { NewPost, PostsRepository } from "../social/social.repository";
import { PUBLIC_POST_SQL } from "../social/social-projection";

/** One projection query per page; the photo bytea is never selected here. */
export function publicPostsQuery(
  manager: EntityManager,
): SelectQueryBuilder<AuthorPost> {
  return manager
    .getRepository(AuthorPost)
    .createQueryBuilder("post")
    .innerJoin("users", "author", "author.id = post.author_user_id")
    .leftJoin("user_profiles", "profile", "profile.user_id = author.id")
    .leftJoin(
      "organizations",
      "organization",
      "organization.account_id = author.id",
    )
    .where(PUBLIC_POST_SQL);
}

export function selectPostDtos(
  query: SelectQueryBuilder<AuthorPost>,
): Promise<PostRow[]> {
  return query
    .select([
      'post.id AS "id"',
      'post.text AS "text"',
      'post.photo_mime AS "photoMime"',
      'post.created_at AS "createdAt"',
      'author.id AS "authorId"',
      'author.role AS "role"',
      'author.name AS "userName"',
      'organization.id AS "organizationId"',
      'organization.name AS "organizationName"',
    ])
    .getRawMany<PostRow>();
}

interface PostRow {
  id: number;
  text: string;
  photoMime: string | null;
  createdAt: Date;
  authorId: number;
  role: string;
  userName: string;
  organizationId: number | null;
  organizationName: string | null;
}

export function postRowToDto(row: PostRow): PostDto {
  const organization = row.role === "organization";
  return {
    id: row.id,
    text: row.text,
    createdAt: new Date(row.createdAt).toISOString(),
    photoUrl: row.photoMime ? `/api/v1/posts/${row.id}/photo` : null,
    author: {
      id: row.authorId,
      name: organization ? row.organizationName! : row.userName,
      kind: organization ? "organization" : "user",
      organizationId: organization ? row.organizationId : null,
      profileUrl: organization
        ? `/organizations/${row.organizationId}`
        : `/people/${row.authorId}`,
    },
  };
}

export class TypeOrmPostsRepository implements PostsRepository {
  constructor(private readonly manager: EntityManager) {}

  async create(input: NewPost): Promise<AuthorPost> {
    const repository = this.manager.getRepository(AuthorPost);
    return repository.save(
      repository.create({
        ...input,
        status: PostStatus.Published,
        hiddenReason: null,
        hiddenByUserId: null,
        hiddenAt: null,
        deletedAt: null,
      }),
    );
  }

  async listByAuthor(
    authorId: number,
    query: PostsQueryDto,
  ): Promise<PostDto[]> {
    const builder = publicPostsQuery(this.manager).andWhere(
      "post.author_user_id = :authorId",
      { authorId },
    );
    if (query.beforeId !== undefined)
      builder.andWhere("post.id < :beforeId", { beforeId: query.beforeId });
    return (
      await selectPostDtos(
        builder.orderBy("post.id", "DESC").limit((query.limit ?? 20) + 1),
      )
    ).map(postRowToDto);
  }

  async findPublic(id: number): Promise<PostDto | null> {
    const rows = await selectPostDtos(
      publicPostsQuery(this.manager).andWhere("post.id = :id", { id }),
    );
    return rows[0] ? postRowToDto(rows[0]) : null;
  }

  async findPublicPhoto(
    id: number,
  ): Promise<{ data: Buffer; mime: string } | null> {
    const row = await publicPostsQuery(this.manager)
      .andWhere("post.id = :id AND post.photo IS NOT NULL", { id })
      .select(['post.photo AS "data"', 'post.photo_mime AS "mime"'])
      .getRawOne<{ data: Buffer; mime: string }>();
    return row ?? null;
  }

  async deleteOwn(id: number, authorId: number, at: Date): Promise<void> {
    await this.manager.transaction(async (manager) => {
      const repository = manager.getRepository(AuthorPost);
      const post = await repository.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!post) throw ApiException.notFound("Пост не найден");
      if (post.authorUserId !== authorId)
        throw ApiException.forbidden("Нельзя удалить чужой пост");
      if (post.status !== PostStatus.Deleted)
        await repository.update(id, {
          status: PostStatus.Deleted,
          text: "",
          photo: null,
          photoMime: null,
          deletedAt: at,
        });
    });
  }
}
