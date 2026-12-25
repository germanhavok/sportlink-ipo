import type { IEventComment } from '@/shared/api/events/model/types';
import { addDays } from '@/shared/lib/datetime';
import { formatDateTime, getBrowserTimeZone } from '@/shared/lib/event-time';

export const COMMENT_MAX_LENGTH = 2000;

const COMMENT_HIDDEN_LABEL = 'Сообщение скрыто модератором';
const COMMENT_DELETED_LABEL = 'Сообщение удалено автором';
export const COMMENT_ORGANIZER_LABEL = 'Организатор';
const COMMENT_ANONYMOUS_LABEL = 'Участник';

/** Вопрос и ответы на него: вложенность в обсуждении ровно один уровень. */
export interface IDiscussionThread {
  root: IEventComment;
  replies: IEventComment[];
}

const createdAtMs = (comment: IEventComment): number => {
  const ms = Date.parse(comment.createdAt);
  return Number.isNaN(ms) ? 0 : ms;
};

const byCreatedAt = (a: IEventComment, b: IEventComment): number => createdAtMs(a) - createdAtMs(b) || a.id - b.id;

/**
 * Собирает плоский список сообщений в ветки. Корни идут в порядке выдачи, ответы — по времени.
 * Ответ на ответ складывается под корень ветки. Ответ, чей родитель (или корень ветки) не пришёл — другая
 * страница, удалён, — показывается как корень, а не теряется. Повторы одного `id` (сдвиг страниц при «Показать ещё») отбрасываются.
 */
export const groupComments = (items: IEventComment[]): IDiscussionThread[] => {
  const byId = new Map<number, IEventComment>();
  for (const item of items) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }

  const threads = new Map<number, IDiscussionThread>();
  const replies: { comment: IEventComment; rootId: number }[] = [];
  for (const comment of byId.values()) {
    const parent = comment.parentId === null ? undefined : byId.get(comment.parentId);
    const rootOfParent = parent && parent.parentId !== null ? byId.get(parent.parentId) : parent;
    if (rootOfParent && rootOfParent.parentId === null && rootOfParent.id !== comment.id) {
      replies.push({ comment, rootId: rootOfParent.id });
    } else {
      threads.set(comment.id, { root: comment, replies: [] });
    }
  }
  for (const { comment, rootId } of replies.sort((a, b) => byCreatedAt(a.comment, b.comment))) {
    threads.get(rootId)?.replies.push(comment);
  }
  return [...threads.values()];
};

/** Имя автора для подписи; пустое имя заменяется нейтральным «Участник». */
export const getCommentAuthorLabel = (comment: Pick<IEventComment, 'author'>): string =>
  comment.author.name.trim() || COMMENT_ANONYMOUS_LABEL;

/** Текст сообщения; у скрытых и удалённых вместо `body: null` — заглушка. */
export const getCommentBodyLabel = (comment: Pick<IEventComment, 'status' | 'body'>): string => {
  if (comment.status === 'hidden') {
    return COMMENT_HIDDEN_LABEL;
  }
  if (comment.status === 'deleted') {
    return COMMENT_DELETED_LABEL;
  }
  return comment.body ?? '';
};

/** Показывает время сообщения относительно местной даты пользователя; у сообщений другого года указывает год. */
export const formatCommentTime = (iso: string, nowMs: number, timeZone = getBrowserTimeZone()): string => {
  const moment = formatDateTime(iso, { timeZone, mode: 'input' });
  const now = formatDateTime(new Date(nowMs), { timeZone, mode: 'input' });
  if (!moment || !now) return '';
  const date = moment.slice(0, 10);
  const today = now.slice(0, 10);
  const time = formatDateTime(iso, { timeZone, mode: 'time' });
  if (date >= today) return `сегодня в ${time}`;
  if (date === addDays(today, -1)) return `вчера в ${time}`;
  const label = formatDateTime(iso, {
    timeZone,
    options: { day: 'numeric', month: 'long', ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) },
  });
  return `${label} в ${time}`;
};

/** Ошибка текста сообщения (после обрезки пробелов должно остаться 1..2000 символов) или `null`, если всё в порядке. */
export const validateCommentBody = (value: string): string | null => {
  const length = value.trim().length;
  if (length === 0) {
    return 'Напишите сообщение';
  }
  if (length > COMMENT_MAX_LENGTH) {
    return `Не больше ${COMMENT_MAX_LENGTH} символов`;
  }
  return null;
};
