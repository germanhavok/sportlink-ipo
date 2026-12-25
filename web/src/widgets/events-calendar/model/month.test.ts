import { afterEach, describe, expect, it, vi } from 'vitest';
import { isEventInMonthGrid, isEventInPeriod, toEventDayKey } from './month';

afterEach(() => vi.unstubAllEnvs());

describe('день мероприятия в календаре', () => {
  const startsAt = '2026-10-20T20:30:00Z';

  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('показывает офлайн в местном дне для %s', (timeZone) => {
    expect(toEventDayKey({ startsAt, locationType: 'venue' }, timeZone)).toBe(
      timeZone === 'Europe/Moscow' ? '2026-10-20' : '2026-10-21',
    );
  });

  it('переносит онлайн на следующий день в Красноярске', () => {
    expect(toEventDayKey({ startsAt, locationType: 'online' }, 'Europe/Moscow')).toBe('2026-10-20');
    expect(toEventDayKey({ startsAt, locationType: 'online' }, 'Asia/Krasnoyarsk')).toBe('2026-10-21');
  });

  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('оставляет только видимые дни без дублей в %s', (timeZone) => {
    vi.stubEnv('TZ', timeZone);
    const month = new Date(2026, 9, 1);
    const events = [
      { id: 1, startsAt: '2026-09-27T21:30:00Z', locationType: 'venue' },
      { id: 2, startsAt: '2026-11-08T20:30:00Z', locationType: 'venue' },
      { id: 3, startsAt: '2026-11-08T20:30:00Z', locationType: 'online' },
      { id: 4, startsAt: '2026-09-27T20:30:00Z', locationType: 'venue' },
      { id: 5, startsAt: '2026-11-08T21:30:00Z', locationType: 'venue' },
    ];
    expect(events.filter((event) => isEventInMonthGrid(event, month, timeZone)).map((event) => event.id)).toEqual(
      timeZone === 'Europe/Moscow' ? [1, 2, 3] : [1, 4],
    );
  });
});

describe('видимый день и неделя с разными часовыми поясами', () => {
  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('отбирает границы дня для офлайна и онлайна в %s', (timeZone) => {
    vi.stubEnv('TZ', timeZone);
    const date = new Date(2026, 9, 20);
    const late = { startsAt: '2026-10-20T20:30:00Z', locationType: 'venue' };
    const early = { startsAt: '2026-10-19T20:30:00Z', locationType: 'venue' };
    expect(isEventInPeriod(late, date, 'day', timeZone)).toBe(timeZone === 'Europe/Moscow');
    expect(isEventInPeriod(early, date, 'day', timeZone)).toBe(timeZone === 'Asia/Krasnoyarsk');
    expect(isEventInPeriod({ ...late, locationType: 'online' }, date, 'day', timeZone)).toBe(
      timeZone === 'Europe/Moscow',
    );
    expect(isEventInPeriod({ ...early, locationType: 'online' }, date, 'day', timeZone)).toBe(
      timeZone === 'Asia/Krasnoyarsk',
    );
  });

  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('отбирает воскресенье на границе недели в %s', (timeZone) => {
    vi.stubEnv('TZ', timeZone);
    const date = new Date(2026, 9, 31);
    const event = { startsAt: '2026-11-01T20:30:00Z', locationType: 'venue' };
    expect(isEventInPeriod(event, date, 'week', timeZone)).toBe(timeZone === 'Europe/Moscow');
    expect(isEventInPeriod({ ...event, locationType: 'online' }, date, 'week', timeZone)).toBe(
      timeZone === 'Europe/Moscow',
    );
    expect(isEventInPeriod({ ...event, startsAt: '2026-11-01T21:30:00Z' }, date, 'week', timeZone)).toBe(false);
  });
});
