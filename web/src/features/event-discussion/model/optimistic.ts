import type { IEventComment, IEventCommentsPage } from '@/shared/api/events/model/types';
import type { InfiniteData } from '@tanstack/react-query';

export type ICommentsCache = InfiniteData<IEventCommentsPage, number>;

let lastOptimisticId = 0;

/** Временный отрицательный `id` для сообщения, которое ещё не подтвердил сервер: с настоящими он не пересечётся. */
export const createOptimisticId = (): number => {
  lastOptimisticId -= 1;
  return lastOptimisticId;
};

export const isPendingComment = (comment: Pick<IEventComment, 'id'>): boolean => comment.id < 0;

const mapPages = (data: ICommentsCache, map: (page: IEventCommentsPage, index: number) => IEventCommentsPage) => ({
  ...data,
  pages: data.pages.map(map),
});

const hasMorePages = (data: ICommentsCache): boolean => {
  const last = data.pages.at(-1);
  return !!last && last.page * last.limit < last.total;
};

export const findComment = (data: ICommentsCache, id: number): IEventComment | undefined => {
  for (const page of data.pages) {
    const found = page.items.find((item) => item.id === id);
    if (found) return found;
  }
  return undefined;
};

/**
 * Можно ли показать новое сообщение сразу. Список идёт по времени, поэтому и вопрос, и ответ попадают в конец
 * всего обсуждения. Показываем, только если после перезапроса загруженных страниц сообщение останется на них:
 * все страницы загружены и в последней есть место (иначе оно переедет на следующую). Для ответа вопрос
 * должен быть на экране.
 */
export const canInsertOptimistically = (data: ICommentsCache | undefined, parentId: number | null): boolean => {
  const last = data?.pages.at(-1);
  if (!data || !last || hasMorePages(data) || last.items.length >= last.limit) return false;
  return parentId === null || findComment(data, parentId) !== undefined;
};

/** Добавляет сообщение в последнюю загруженную страницу и увеличивает общее число. */
export const appendComment = (data: ICommentsCache, comment: IEventComment): ICommentsCache => {
  const lastIndex = data.pages.length - 1;
  return mapPages(data, (page, index) => ({
    ...page,
    total: page.total + 1,
    items: index === lastIndex ? [...page.items, comment] : page.items,
  }));
};

/** Откат оптимистичного добавления: убирает сообщение и возвращает общее число. */
export const removeComment = (data: ICommentsCache, id: number): ICommentsCache => {
  if (!findComment(data, id)) return data;
  return mapPages(data, (page) => ({
    ...page,
    total: Math.max(0, page.total - 1),
    items: page.items.filter((item) => item.id !== id),
  }));
};

/** Подменяет сообщение (временное — подтверждённым, удалённое — его прежней версией при откате). */
export const replaceComment = (data: ICommentsCache, id: number, next: IEventComment): ICommentsCache =>
  mapPages(data, (page) => ({
    ...page,
    items: page.items.map((item) => (item.id === id ? next : item)),
  }));

/** Оптимистичное удаление автором: тот же вид, который вернёт сервер, — `status: deleted`, `body: null`. */
export const markCommentDeleted = (data: ICommentsCache, id: number): ICommentsCache => {
  const comment = findComment(data, id);
  return comment ? replaceComment(data, id, { ...comment, status: 'deleted', body: null }) : data;
};
