import type { IEventComment } from '@/shared/api/events/model/types';
import { describe, expect, it } from 'vitest';
import {
  appendComment,
  canInsertOptimistically,
  type ICommentsCache,
  markCommentDeleted,
  removeComment,
  replaceComment,
} from './optimistic';

const makeComment = (id: number, parentId: number | null = null): IEventComment => ({
  id,
  eventId: 1,
  parentId,
  author: { id: 7, name: 'Анна' },
  isOrganizer: false,
  body: `Сообщение ${id}`,
  status: 'visible',
  createdAt: '2026-10-20T10:00:00.000Z',
});

const makeCache = (total = 2, limit = 20): ICommentsCache => ({
  pages: [{ items: [makeComment(1), makeComment(2, 1)], total, page: 1, limit }],
  pageParams: [1],
});

describe('откат оптимистичного сообщения', () => {
  it('добавление и откат возвращают прежний список и счётчик', () => {
    const optimistic = makeComment(-1);
    const added = appendComment(makeCache(), optimistic);
    expect(added.pages[0].items.map((item) => item.id)).toEqual([1, 2, -1]);
    expect(added.pages[0].total).toBe(3);

    const rolledBack = removeComment(added, -1);
    expect(rolledBack.pages[0].items.map((item) => item.id)).toEqual([1, 2]);
    expect(rolledBack.pages[0].total).toBe(2);
  });

  it('откат несуществующего сообщения ничего не меняет', () => {
    const cache = makeCache();
    expect(removeComment(cache, -5)).toBe(cache);
  });

  it('подтверждённое сообщение занимает место временного', () => {
    const added = appendComment(makeCache(), makeComment(-1));
    const confirmed = replaceComment(added, -1, makeComment(3));
    expect(confirmed.pages[0].items.map((item) => item.id)).toEqual([1, 2, 3]);
  });
});

describe('удаление своего сообщения', () => {
  it('превращает в заглушку без текста, откат возвращает прежнее', () => {
    const cache = makeCache();
    const deleted = markCommentDeleted(cache, 2);
    expect(deleted.pages[0].items[1]).toMatchObject({ status: 'deleted', body: null });

    const restored = replaceComment(deleted, 2, cache.pages[0].items[1]);
    expect(restored.pages[0].items[1]).toMatchObject({ status: 'visible', body: 'Сообщение 2' });
  });
});

describe('canInsertOptimistically', () => {
  it('сообщение сразу не показывается, пока есть незагруженные страницы', () => {
    expect(canInsertOptimistically(makeCache(2), null)).toBe(true);
    expect(canInsertOptimistically(makeCache(45), null)).toBe(false);
    expect(canInsertOptimistically(makeCache(45, 2), null)).toBe(false);
    expect(canInsertOptimistically(undefined, null)).toBe(false);
  });

  it('не показывается и тогда, когда последняя страница заполнена: после перезапроса оно уйдёт на следующую', () => {
    expect(canInsertOptimistically(makeCache(2, 2), null)).toBe(false);
    expect(canInsertOptimistically(makeCache(2, 2), 1)).toBe(false);
  });

  it('ответ показывается, только если вопрос уже на экране и других страниц нет', () => {
    expect(canInsertOptimistically(makeCache(2), 1)).toBe(true);
    expect(canInsertOptimistically(makeCache(2), 99)).toBe(false);
    expect(canInsertOptimistically(makeCache(45), 1)).toBe(false);
  });
});
