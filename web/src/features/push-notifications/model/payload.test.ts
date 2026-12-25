import { describe, expect, it } from 'vitest';
import { buildPushNotificationOptions, parsePushPayload, PUSH_NOTIFICATION_SOURCE, toSafePushLink } from './payload';

describe('toSafePushLink', () => {
  it('пропускает относительный путь сайта', () => {
    expect(toSafePushLink('/events/42?tab=chat')).toBe('/events/42?tab=chat');
  });

  it.each(['https://evil.example/', '//evil.example', '/\\evil.example', 'javascript:alert(1)', ''])(
    'заменяет %j на главную',
    (link) => {
      expect(toSafePushLink(link)).toBe('/');
    },
  );
});

describe('parsePushPayload', () => {
  it('разбирает сообщение бэкенда и строит уведомление с тегом по id', () => {
    const payload = parsePushPayload({
      id: 'b1c2',
      type: 'comment_reply',
      title: 'Ответ на комментарий',
      body: 'Вам ответили',
      link: '/events/7',
    });

    expect(payload).toEqual({
      id: 'b1c2',
      type: 'comment_reply',
      title: 'Ответ на комментарий',
      body: 'Вам ответили',
      link: '/events/7',
    });
    expect(buildPushNotificationOptions(payload!)).toMatchObject({
      body: 'Вам ответили',
      tag: 'b1c2',
      data: { source: PUSH_NOTIFICATION_SOURCE, link: '/events/7' },
    });
  });

  it('пустая ссылка ведёт на главную', () => {
    expect(parsePushPayload({ id: '1', title: 'Т', body: '', link: '' })?.link).toBe('/');
  });

  it('не показывает сообщение без id или заголовка', () => {
    expect(parsePushPayload(undefined)).toBeNull();
    expect(parsePushPayload({ title: 'Без id' })).toBeNull();
    expect(parsePushPayload({ id: '1', title: 42 })).toBeNull();
  });
});
