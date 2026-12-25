import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { AuthorsService } from "../social/authors.service";
import {
  CreatePostDto,
  MAX_POST_TEXT,
  PostDto,
  PostPageDto,
  PostsQueryDto,
} from "../social/social.dto";
import { POSTS_REPOSITORY, PostsRepository } from "../social/social.repository";
import { toPostDto } from "../social/social-projection";
import { decodePostPhoto } from "./post-photo";

@Injectable()
export class PostsService {
  constructor(
    @Inject(POSTS_REPOSITORY) private readonly posts: PostsRepository,
    private readonly authors: AuthorsService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
  ) {}
  async create(dto: CreatePostDto, actor: AuthenticatedUser): Promise<PostDto> {
    const author = await this.authors.requirePublisher(actor.id);
    const text = dto.text?.trim() ?? "";
    if (text.length > MAX_POST_TEXT)
      throw ApiException.badRequest(
        "Текст поста должен быть не длиннее 5000 символов",
      );
    const photo =
      dto.photoBase64 === undefined ? null : decodePostPhoto(dto.photoBase64);
    if (!text && !photo)
      throw ApiException.badRequest("Добавьте текст или фото");
    const post = await this.transactions.run(async (tx) => {
      const saved = await tx.posts.create({
        authorUserId: actor.id,
        text,
        photo: photo?.data ?? null,
        photoMime: photo?.mime ?? null,
        createdAt: this.clock.now(),
      });
      await tx.subscriptions.notifyFollowers(saved, author);
      return saved;
    });
    return toPostDto(post, author);
  }
  async list(authorId: number, query: PostsQueryDto): Promise<PostPageDto> {
    await this.authors.findPublic(authorId);
    const limit = query.limit ?? 20;
    const rows = await this.posts.listByAuthor(authorId, query);
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? items.at(-1)!.id : null };
  }
  async find(id: number): Promise<PostDto> {
    const post = await this.posts.findPublic(id);
    if (!post) throw ApiException.notFound("Пост не найден");
    return post;
  }
  async photo(id: number): Promise<{ data: Buffer; mime: string }> {
    const photo = await this.posts.findPublicPhoto(id);
    if (!photo) throw ApiException.notFound("Фото не найдено");
    return photo;
  }
  deleteOwn(id: number, actor: AuthenticatedUser): Promise<void> {
    return this.posts.deleteOwn(id, actor.id, this.clock.now());
  }
}
