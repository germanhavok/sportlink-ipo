import { ApiException } from "../common/api-exception";
import { UserProfile } from "../profiles/user-profile.entity";
import { AuthorPost, PostStatus } from "../social/post.entity";
import { AuthorDto, PostDto, PostsQueryDto } from "../social/social.dto";
import { toPostDto } from "../social/social-projection";
import { NewPost, PostsRepository } from "../social/social.repository";
import { User } from "../users/user.entity";

export interface PostsStore {
  posts: AuthorPost[];
  postSequence: number;
  users: User[];
  organizations: {
    id: number;
    accountId: number;
    name: string;
    status: string;
  }[];
  userProfiles: UserProfile[];
}

export function publicAuthorFromState(
  state: PostsStore,
  id: number,
): AuthorDto | null {
  const user = state.users.find((item) => item.id === id);
  if (
    user?.role === "user" &&
    state.userProfiles.some(
      (profile) => profile.userId === id && profile.isPublic,
    )
  ) {
    return {
      id,
      name: user.name,
      kind: "user",
      organizationId: null,
      profileUrl: `/people/${id}`,
    };
  }
  const organization =
    user?.role === "organization"
      ? state.organizations.find(
          (item) => item.accountId === id && item.status === "approved",
        )
      : null;
  return organization
    ? {
        id,
        name: organization.name,
        kind: "organization",
        organizationId: organization.id,
        profileUrl: `/organizations/${organization.id}`,
      }
    : null;
}

export class InMemoryPostsRepository implements PostsRepository {
  constructor(private readonly getState: () => PostsStore) {}
  async create(input: NewPost): Promise<AuthorPost> {
    const post: AuthorPost = {
      ...input,
      photo: input.photo ? Buffer.from(input.photo) : null,
      id: ++this.getState().postSequence,
      status: PostStatus.Published,
      hiddenReason: null,
      hiddenByUserId: null,
      hiddenAt: null,
      deletedAt: null,
    };
    this.getState().posts.push(post);
    return { ...post };
  }
  async listByAuthor(
    authorId: number,
    query: PostsQueryDto,
  ): Promise<PostDto[]> {
    const author = publicAuthorFromState(this.getState(), authorId);
    if (!author) return [];
    return this.getState()
      .posts.filter(
        (post) =>
          post.authorUserId === authorId &&
          post.status === PostStatus.Published &&
          (query.beforeId === undefined || post.id < query.beforeId),
      )
      .sort((a, b) => b.id - a.id)
      .slice(0, (query.limit ?? 20) + 1)
      .map((post) => toPostDto(post, author));
  }
  async findPublic(id: number): Promise<PostDto | null> {
    const post = this.getState().posts.find(
      (item) => item.id === id && item.status === PostStatus.Published,
    );
    const author = post
      ? publicAuthorFromState(this.getState(), post.authorUserId)
      : null;
    return post && author ? toPostDto(post, author) : null;
  }
  async findPublicPhoto(
    id: number,
  ): Promise<{ data: Buffer; mime: string } | null> {
    if (!(await this.findPublic(id))) return null;
    const post = this.getState().posts.find((item) => item.id === id)!;
    return post.photo && post.photoMime
      ? { data: Buffer.from(post.photo), mime: post.photoMime }
      : null;
  }
  async deleteOwn(id: number, authorId: number, at: Date): Promise<void> {
    const post = this.getState().posts.find((item) => item.id === id);
    if (!post) throw ApiException.notFound("Пост не найден");
    if (post.authorUserId !== authorId)
      throw ApiException.forbidden("Нельзя удалить чужой пост");
    if (post.status !== PostStatus.Deleted)
      Object.assign(post, {
        status: PostStatus.Deleted,
        text: "",
        photo: null,
        photoMime: null,
        deletedAt: at,
      });
  }
}
