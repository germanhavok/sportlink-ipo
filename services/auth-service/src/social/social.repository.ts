import type { SubscribedAuthorDto } from "../subscriptions/subscriptions.dto";
import { AuthorDto, PostDto, PostsQueryDto, AdminPostDto } from "./social.dto";
import { AuthorPost } from "./post.entity";
import { Page, PageRequest } from "../common/pagination";
export interface NewPost {
  authorUserId: number;
  text: string;
  photo: Buffer | null;
  photoMime: string | null;
  createdAt: Date;
}
export interface PostsRepository {
  create(input: NewPost): Promise<AuthorPost>;
  listByAuthor(authorId: number, query: PostsQueryDto): Promise<PostDto[]>;
  findPublic(id: number): Promise<PostDto | null>;
  findPublicPhoto(id: number): Promise<{ data: Buffer; mime: string } | null>;
  deleteOwn(id: number, authorId: number, at: Date): Promise<void>;
}
export interface SubscriptionsRepository {
  listFollowing(
    followerId: number,
    query: PostsQueryDto,
  ): Promise<SubscribedAuthorDto[]>;
  isSubscribed(followerId: number, authorId: number): Promise<boolean>;
  follow(followerId: number, authorId: number, at: Date): Promise<void>;
  unfollow(followerId: number, authorId: number): Promise<void>;
  feed(followerId: number, query: PostsQueryDto): Promise<PostDto[]>;
  /** Один INSERT SELECT для всех подписчиков; вызывается внутри транзакции создания поста. */
  notifyFollowers(post: AuthorPost, author: AuthorDto): Promise<void>;
}
export interface PostModerationRepository {
  list(page: PageRequest): Promise<Page<AdminPostDto>>;
  /** Блокировка строки; 404 для удалённого/неизвестного, 409 при повторном скрытии. */
  hide(
    id: number,
    moderatorId: number,
    reason: string,
    at: Date,
  ): Promise<AuthorPost>;
}
export const POSTS_REPOSITORY = Symbol("POSTS_REPOSITORY");
export const SUBSCRIPTIONS_REPOSITORY = Symbol("SUBSCRIPTIONS_REPOSITORY");
export const POST_MODERATION_REPOSITORY = Symbol("POST_MODERATION_REPOSITORY");
