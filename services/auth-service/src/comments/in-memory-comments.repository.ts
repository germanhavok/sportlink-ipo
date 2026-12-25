import { ApiException } from "../common/api-exception";
import { Page, PageRequest, pageOffset } from "../common/pagination";
import { UsersRepository } from "../users/users.repository";
import { CommentsRepository, NewComment } from "./comments.repository";
import { CommentStatus, EventComment } from "./event-comment.entity";

/** Повторяет хранение обсуждения в памяти для HTTP-тестов без базы данных. */
export class InMemoryCommentsRepository implements CommentsRepository {
  constructor(
    private readonly users: UsersRepository,
    private readonly state: () => {
      comments: EventComment[];
      commentSequence: number;
    } = (() => {
      const local = { comments: [] as EventComment[], commentSequence: 0 };
      return () => local;
    })(),
  ) {}

  private get comments(): EventComment[] {
    return this.state().comments;
  }

  /** Возвращает копию сообщения с актуальным именем автора или отсутствующей связью. */
  async findById(id: number): Promise<EventComment | null> {
    const comment = this.comments.find((item) => item.id === id);
    return comment
      ? {
          ...structuredClone(comment),
          author: await this.users.findById(comment.authorUserId),
        }
      : null;
  }

  /** Возвращает детерминированную страницу, включая заглушки скрытых и удалённых сообщений. */
  async list(eventId: number, page: PageRequest): Promise<Page<EventComment>> {
    const items = this.comments
      .filter((item) => item.eventId === eventId)
      .sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id,
      );
    return {
      total: items.length,
      items: await Promise.all(
        items
          .slice(pageOffset(page), pageOffset(page) + page.limit)
          .map((item) => this.findById(item.id) as Promise<EventComment>),
      ),
    };
  }

  /** Сохраняет сообщение, проверяя принадлежность корневого родителя мероприятию. */
  async create(data: NewComment): Promise<EventComment> {
    if (data.parentId !== null) {
      const parent = this.comments.find((item) => item.id === data.parentId);
      if (
        !parent ||
        parent.eventId !== data.eventId ||
        parent.parentId !== null
      )
        throw ApiException.badRequest(
          "Можно ответить только на корневое сообщение этого мероприятия",
        );
    }
    const comment = {
      ...structuredClone(data),
      id: ++this.state().commentSequence,
      status: CommentStatus.Visible,
      hiddenReason: null,
      hiddenByUserId: null,
      hiddenAt: null,
      deletedAt: null,
      author: null,
      parent: null,
      hiddenBy: null,
    } as EventComment;
    this.comments.push(comment);
    return (await this.findById(comment.id))!;
  }

  /** Снимает скрытие без изменения текста, ответов и отметки удаления автором. */
  async restore(id: number): Promise<EventComment> {
    const comment = this.comments.find((item) => item.id === id);
    if (!comment) throw ApiException.notFound("Сообщение не найдено");
    if (comment.status === CommentStatus.Hidden)
      Object.assign(comment, {
        status: CommentStatus.Visible,
        hiddenReason: null,
        hiddenByUserId: null,
        hiddenAt: null,
      });
    return (await this.findById(id))!;
  }

  /** Скрывает выбранное сообщение независимо от его ответов. */
  async hide(
    id: number,
    moderatorId: number,
    reason: string,
    at: Date,
  ): Promise<EventComment> {
    const comment = this.comments.find((item) => item.id === id);
    if (!comment) throw ApiException.notFound("Сообщение не найдено");
    Object.assign(comment, {
      status: CommentStatus.Hidden,
      hiddenReason: reason,
      hiddenByUserId: moderatorId,
      hiddenAt: at,
    });
    return (await this.findById(id))!;
  }

  /** Мягко удаляет собственный текст и сохраняет скрытое состояние модерации. */
  async deleteOwn(
    eventId: number,
    id: number,
    authorId: number,
    at: Date,
  ): Promise<void> {
    const comment = this.comments.find(
      (item) => item.id === id && item.eventId === eventId,
    );
    if (!comment) throw ApiException.notFound("Сообщение не найдено");
    if (comment.authorUserId !== authorId)
      throw ApiException.forbidden("Нельзя удалить чужое сообщение");
    if (!comment.deletedAt)
      Object.assign(comment, {
        body: "Сообщение удалено автором",
        deletedAt: at,
      });
  }
}
