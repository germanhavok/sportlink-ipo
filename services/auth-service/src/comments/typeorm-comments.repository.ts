import { EntityManager } from "typeorm";
import { ActivityEvent } from "../events/activity-event.entity";
import { ApiException } from "../common/api-exception";
import { Page, PageRequest, pageOffset } from "../common/pagination";
import { CommentsRepository, NewComment } from "./comments.repository";
import { CommentStatus, EventComment } from "./event-comment.entity";

/** Хранит обсуждение в PostgreSQL; запись сериализуется с изменением статуса мероприятия. */
export class TypeOrmCommentsRepository implements CommentsRepository {
  constructor(private readonly manager: EntityManager) {}

  /** Загружает сообщение с публичным автором для проверки родителя и формирования ответа. */
  findById(id: number): Promise<EventComment | null> {
    return this.manager
      .getRepository(EventComment)
      .findOne({ where: { id }, relations: { author: true } });
  }

  /** Читает страницу и количество из единого снимка, сохраняя порядок сообщений с одинаковым временем. */
  async list(eventId: number, page: PageRequest): Promise<Page<EventComment>> {
    return this.manager.transaction("REPEATABLE READ", async (manager) => {
      const [items, total] = await manager
        .getRepository(EventComment)
        .findAndCount({
          where: { eventId },
          relations: { author: true },
          order: { createdAt: "ASC", id: "ASC" },
          skip: pageOffset(page),
          take: page.limit,
        });
      return { items, total };
    });
  }

  /** Проверяет статус под блокировкой события и родителя в той же транзакции, что создаёт сообщение. */
  async create(data: NewComment): Promise<EventComment> {
    return this.manager.transaction(async (manager) => {
      const event = await manager
        .getRepository(ActivityEvent)
        .findOne({
          where: { id: data.eventId },
          lock: { mode: "pessimistic_write" },
        });
      if (!event) throw ApiException.notFound("Мероприятие не найдено");
      if (event.status !== "published")
        throw ApiException.conflict("Обсуждение закрыто");
      const repository = manager.getRepository(EventComment);
      if (data.parentId !== null) {
        const parent = await repository.findOneBy({ id: data.parentId });
        if (
          !parent ||
          parent.eventId !== data.eventId ||
          parent.parentId !== null
        )
          throw ApiException.badRequest(
            "Можно ответить только на корневое сообщение этого мероприятия",
          );
      }
      const comment = await repository.save(
        repository.create({
          ...data,
          status: CommentStatus.Visible,
          hiddenReason: null,
          hiddenByUserId: null,
          hiddenAt: null,
          deletedAt: null,
        }),
      );
      return (await repository.findOne({
        where: { id: comment.id },
        relations: { author: true },
      }))!;
    });
  }

  /** Снимает скрытие атомарно; повторный вызов не изменяет видимое сообщение. */
  async restore(id: number): Promise<EventComment> {
    await this.manager.getRepository(EventComment).update(
      { id, status: CommentStatus.Hidden },
      {
        status: CommentStatus.Visible,
        hiddenReason: null,
        hiddenByUserId: null,
        hiddenAt: null,
      },
    );
    const comment = await this.findById(id);
    if (!comment) throw ApiException.notFound("Сообщение не найдено");
    return comment;
  }

  /** Атомарно скрывает одно сообщение и возвращает его с текущим публичным автором. */
  async hide(
    id: number,
    moderatorId: number,
    reason: string,
    at: Date,
  ): Promise<EventComment> {
    const result = await this.manager
      .getRepository(EventComment)
      .update(id, {
        status: CommentStatus.Hidden,
        hiddenReason: reason,
        hiddenByUserId: moderatorId,
        hiddenAt: at,
      });
    if (!result.affected) throw ApiException.notFound("Сообщение не найдено");
    return (await this.findById(id))!;
  }

  /** Заменяет только собственный текст; блокировка сохраняет параллельную модерацию и идемпотентность удаления. */
  async deleteOwn(
    eventId: number,
    id: number,
    authorId: number,
    at: Date,
  ): Promise<void> {
    await this.manager.transaction(async (manager) => {
      const repository = manager.getRepository(EventComment);
      const comment = await repository.findOne({
        where: { id, eventId },
        lock: { mode: "pessimistic_write" },
      });
      if (!comment) throw ApiException.notFound("Сообщение не найдено");
      if (comment.authorUserId !== authorId)
        throw ApiException.forbidden("Нельзя удалить чужое сообщение");
      if (!comment.deletedAt)
        await repository.update(id, {
          body: "Сообщение удалено автором",
          deletedAt: at,
        });
    });
  }
}
