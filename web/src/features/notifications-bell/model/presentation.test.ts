import type { INotification } from '@/shared/api/notifications/model/types';
import { describe, expect, it } from 'vitest';
import { formatNotificationTime, formatUnreadCount, getNotificationHref, groupNotifications } from './presentation';

const timeZone = 'Asia/Krasnoyarsk';
const now = new Date('2026-10-20T12:00:00+07:00');
const today = '2026-10-20T09:05:00+07:00';
const yesterday = '2026-10-19T23:59:00+07:00';
const notification = (id: number, createdAt: string): INotification => ({
  id,
  createdAt,
  title: 'Заявка принята',
  body: 'Вы записаны на встречу',
  type: 'participation_confirmed',
  link: '/events/7',
  payload: null,
  readAt: null,
});

describe('представление уведомлений', () => {
  it.each([
    [0, '0'],
    [1, '1'],
    [99, '99'],
    [100, '99+'],
    [500, '99+'],
  ])('форматирует счётчик %s', (count, label) => {
    expect(formatUnreadCount(count)).toBe(label);
  });

  it('показывает время сегодня и дату ранее в часовом поясе пользователя', () => {
    expect(formatNotificationTime(today, now, timeZone)).toBe('09:05');
    expect(formatNotificationTime(yesterday, now, timeZone)).toBe('19 окт. 2026 г., 23:59');
    expect(formatNotificationTime('invalid', now)).toBe('Время неизвестно');
  });

  it('группирует по локальной полуночи, сохраняет порядок и не создаёт пустых групп', () => {
    const items = [notification(3, today), notification(2, today), notification(1, yesterday)];
    expect(groupNotifications(items, now)).toEqual([
      { title: 'Сегодня', items: items.slice(0, 2) },
      { title: 'Ранее', items: items.slice(2) },
    ]);
    expect(groupNotifications([items[2]], now).map((group) => group.title)).toEqual(['Ранее']);
    expect(groupNotifications([], now)).toEqual([]);
  });

  it.each([
    null,
    '',
    'javascript:alert(1)',
    'https://example.com',
    '//example.com',
    '/\\example.com',
    '/\n/example.com',
  ])('отклоняет небезопасную ссылку %s', (link) => {
    expect(getNotificationHref(link)).toBeNull();
  });

  it('сохраняет относительный маршрут, параметры и якорь', () => {
    expect(getNotificationHref('/my-events/7?tab=applications#new')).toBe('/my-events/7?tab=applications#new');
  });

  it('открывает опубликованный пост и профиль автора из уведомления о скрытии', () => {
    const published: INotification = {
      ...notification(10, today),
      type: 'post_published',
      link: '/posts/42',
      payload: { postId: 42, authorUserId: 7 },
    };
    const hidden: INotification = {
      ...notification(11, today),
      type: 'post_hidden',
      link: '/people/7',
      body: 'Пост скрыт. Причина: неверные сведения',
      payload: { postId: 42, authorUserId: 7 },
    };
    expect(getNotificationHref(published.link)).toBe('/posts/42');
    expect(getNotificationHref(hidden.link)).toBe('/people/7');
    expect(getNotificationHref('/organizations/12')).toBe('/organizations/12');
    expect(groupNotifications([hidden], now)[0].items[0].body).toContain('Причина: неверные сведения');
  });
});
