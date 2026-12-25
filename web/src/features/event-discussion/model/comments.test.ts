import type { IEventComment } from '@/shared/api/events/model/types';
import { describe, expect, it } from 'vitest';
import { COMMENT_MAX_LENGTH, formatCommentTime as formatTime, groupComments, validateCommentBody } from './comments';

const formatCommentTime = (iso: string, nowMs: number) => formatTime(iso, nowMs, 'Europe/Moscow');

const make = (id: number, over: Partial<IEventComment> = {}): IEventComment => ({
  id,
  eventId: 1,
  parentId: null,
  author: { id: 10 + id, name: `Автор ${id}` },
  isOrganizer: false,
  body: `Сообщение ${id}`,
  status: 'visible',
  createdAt: `2025-10-24T10:0${id}:00Z`,
  ...over,
});

describe('groupComments', () => {
  it('складывает ответы под вопрос по времени, а не по порядку выдачи', () => {
    const threads = groupComments([
      make(1),
      make(2, { parentId: 1, createdAt: '2025-10-24T12:00:00Z' }),
      make(3),
      make(4, { parentId: 1, createdAt: '2025-10-24T11:00:00Z' }),
    ]);
    expect(threads.map((thread) => thread.root.id)).toEqual([1, 3]);
    expect(threads[0].replies.map((reply) => reply.id)).toEqual([4, 2]);
    expect(threads[1].replies).toEqual([]);
  });

  it('ответ без родителя на странице становится корнем и не теряется', () => {
    const threads = groupComments([make(1), make(2, { parentId: 99 })]);
    expect(threads.map((thread) => thread.root.id)).toEqual([1, 2]);
  });

  it('ответ на ответ остаётся в ветке корня, второго уровня нет', () => {
    const threads = groupComments([make(1), make(2, { parentId: 1 }), make(3, { parentId: 2 })]);
    expect(threads.map((thread) => thread.root.id)).toEqual([1]);
    expect(threads[0].replies.map((reply) => reply.id)).toEqual([2, 3]);
  });

  it('ответ на ответ, чей корень не пришёл, становится корнем', () => {
    const threads = groupComments([make(2, { parentId: 1 }), make(3, { parentId: 2 })]);
    expect(threads.map((thread) => thread.root.id)).toEqual([2, 3]);
  });

  it('отбрасывает повтор одного id', () => {
    expect(groupComments([make(1), make(1)])).toHaveLength(1);
  });
});

describe('formatCommentTime', () => {
  // Пятница, 24 октября 2025, 14:30 по Москве (11:30 UTC).
  const now = Date.parse('2025-10-24T11:30:00Z');

  it('сегодня и вчера считаются по московской дате', () => {
    expect(formatCommentTime('2025-10-24T11:20:00Z', now)).toBe('сегодня в 14:20');
    expect(formatCommentTime('2025-10-23T20:59:00Z', now)).toBe('вчера в 23:59');
    // 21:00 UTC — уже полночь следующего дня по Москве.
    expect(formatCommentTime('2025-10-23T21:00:00Z', now)).toBe('сегодня в 00:00');
  });

  it('старые сообщения — с датой, другой год — с годом', () => {
    expect(formatCommentTime('2025-10-12T15:00:00+03:00', now)).toBe('12 октября в 15:00');
    expect(formatCommentTime('2024-12-31T09:05:00Z', now)).toBe('31 декабря 2024 г. в 12:05');
  });

  it('время из будущего не показывается как дата, нечитаемое — пустая строка', () => {
    expect(formatCommentTime('2025-10-24T12:00:00Z', now)).toBe('сегодня в 15:00');
    expect(formatCommentTime('вчера', now)).toBe('');
  });

  it('переход через полночь зависит от местного дня пользователя', () => {
    const midnight = Date.parse('2026-10-20T18:00:00Z');
    expect(formatTime('2026-10-20T16:59:00Z', midnight, 'Europe/Moscow')).toBe('сегодня в 19:59');
    expect(formatTime('2026-10-20T16:59:00Z', midnight, 'Asia/Krasnoyarsk')).toBe('вчера в 23:59');
  });
});

describe('validateCommentBody', () => {
  it('отклоняет пустое и из одних пробелов', () => {
    expect(validateCommentBody('')).not.toBeNull();
    expect(validateCommentBody('  \n ')).not.toBeNull();
  });

  it('принимает границы 1 и 2000 после обрезки пробелов, отклоняет 2001', () => {
    expect(validateCommentBody(' а ')).toBeNull();
    expect(validateCommentBody(`  ${'а'.repeat(COMMENT_MAX_LENGTH)}  `)).toBeNull();
    expect(validateCommentBody('а'.repeat(COMMENT_MAX_LENGTH + 1))).not.toBeNull();
  });
});
