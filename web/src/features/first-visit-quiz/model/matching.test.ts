import { getEvents } from '@/shared/api/events/api/getEvents';
import type { IListedEvent } from '@/shared/api/events/model/types';
import { describe, expect, it, vi } from 'vitest';
import { findMatchingEvents, matchesEvent, matchesPreferredTime, type IMatchingPreferences } from './matching';

vi.mock('@/shared/api/events/api/getEvents', () => ({ getEvents: vi.fn() }));

const preferences: IMatchingPreferences = {
  sportIds: [1, 2],
  levels: { 1: 'beginner' },
  preferredTimeRanges: [],
  radiusKm: 10,
  age: 22,
  locationType: 'any',
  registrationMode: 'any',
  beginnerFriendly: false,
  specialGroupId: null,
};
const event = (overrides: Partial<IListedEvent> = {}): IListedEvent =>
  ({
    id: 1,
    sportId: 1,
    startsAt: '2030-01-07T15:00:00Z',
    endsAt: null,
    minAge: null,
    maxAge: null,
    levelMin: null,
    levelMax: null,
    status: 'published',
    locationType: 'offline',
    registrationMode: 'free',
    beginnerFriendly: true,
    ...overrides,
  }) as IListedEvent;

describe('строгие ограничения подборки', () => {
  it.each([
    { sportId: 3 },
    { minAge: 23 },
    { maxAge: 21 },
    { levelMin: 'intermediate' as const },
    { startsAt: 'invalid' },
  ])('не выдаёт несовместимую встречу: %j', (restriction) => {
    expect(matchesEvent(event(restriction), preferences, 0)).toBe(false);
  });

  it('принимает точные возрастные и уровневые границы, пропущенный возраст не выдумывает', () => {
    expect(
      matchesEvent(event({ minAge: 22, maxAge: 22, levelMin: 'beginner', levelMax: 'beginner' }), preferences, 0),
    ).toBe(true);
    expect(matchesEvent(event({ minAge: 60 }), { ...preferences, age: null }, 0)).toBe(true);
    expect(matchesEvent(event({ levelMax: 'beginner' }), { ...preferences, levels: { 1: 'advanced' } }, 0)).toBe(false);
  });

  it('не применяет радиус без согласованной точки', () => {
    expect(matchesEvent(event({ distanceKm: 20 }), preferences, 0)).toBe(true);
    expect(matchesEvent(event({ distanceKm: 20 }), { ...preferences, near: '55,37' }, 0)).toBe(false);
    expect(matchesEvent(event({ distanceKm: 0 }), { ...preferences, near: '55,37' }, 0)).toBe(true);
    expect(matchesEvent(event({ locationType: 'online' }), { ...preferences, near: '55,37' }, 0)).toBe(true);
  });

  it('показывает только точную выбранную адаптацию и не считает обычную встречу адаптированной', () => {
    const adapted = { ...preferences, specialGroupId: 2 };
    expect(matchesEvent(event({ specialGroupId: 2 }), adapted, 0)).toBe(true);
    expect(matchesEvent(event({ specialGroupId: 3 }), adapted, 0)).toBe(false);
    expect(matchesEvent(event({ specialGroupId: null }), adapted, 0)).toBe(false);
    expect(matchesEvent(event({ specialGroupId: null }), preferences, 0)).toBe(true);
  });

  it.each([null, undefined, NaN, Infinity, -1])(
    'исключает офлайн без достоверного расстояния при активном радиусе: %s',
    (distanceKm) => {
      expect(matchesEvent(event({ distanceKm }), { ...preferences, near: '55,37' }, 0)).toBe(false);
    },
  );

  it('сопоставляет МСК и переход воскресенья в понедельник, не считает касание пересечением', () => {
    expect(matchesPreferredTime(event(), [{ from: 18 * 60, to: 19 * 60 }])).toBe(true);
    expect(matchesPreferredTime(event(), [{ from: 17 * 60, to: 18 * 60 }])).toBe(false);
    expect(
      matchesPreferredTime(event({ startsAt: '2030-01-06T20:30:00Z', endsAt: '2030-01-06T21:30:00Z' }), [
        { from: 0, to: 60 },
      ]),
    ).toBe(true);
  });

  it('читает следующую страницу вместо подмены другим спортом и передаёт отмену публичному API', async () => {
    const request = vi.mocked(getEvents);
    request.mockResolvedValueOnce({
      items: Array.from({ length: 100 }, (_, index) => event({ id: index + 1, sportId: 3 })),
      total: 102,
      page: 1,
      limit: 100,
    });
    request.mockResolvedValueOnce({
      items: [event({ id: 101 }), event({ id: 102, sportId: 2 })],
      total: 102,
      page: 2,
      limit: 100,
    });
    const signal = new AbortController().signal;
    const result = await findMatchingEvents(preferences, signal);
    expect(result.items.map(({ id }) => id)).toEqual([101, 102]);
    expect(result.isTruncated).toBe(false);
    expect(request).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ page: 2, limit: 100, scope: 'upcoming', sort: 'startsAt' }),
      signal,
    );
    expect(request.mock.calls[0][0]).not.toHaveProperty('from');
    expect(request.mock.calls[0][0]).not.toHaveProperty('to');
  });

  it('сообщает о лимите 500 даже с совпадением, но не считает остановку после трёх лимитом', async () => {
    const request = vi.mocked(getEvents);
    request.mockReset();
    const wrongSport = Array.from({ length: 100 }, (_, index) => event({ id: index + 1, sportId: 3 }));
    request.mockResolvedValue({ items: wrongSport, total: 501, page: 1, limit: 100 });
    for (let page = 1; page < 5; page += 1)
      request.mockResolvedValueOnce({ items: wrongSport, total: 501, page, limit: 100 });
    request.mockResolvedValueOnce({
      items: [...wrongSport.slice(0, 99), event({ id: 500 })],
      total: 501,
      page: 5,
      limit: 100,
    });
    const capped = await findMatchingEvents(preferences);
    expect(capped.items).toHaveLength(1);
    expect(capped.isTruncated).toBe(true);
    request.mockReset();
    request.mockResolvedValueOnce({
      items: [event({ id: 1 }), event({ id: 2 }), event({ id: 3 }), ...wrongSport.slice(3)],
      total: 501,
      page: 1,
      limit: 100,
    });
    expect((await findMatchingEvents(preferences)).isTruncated).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('передаёт выбранную адаптацию публичному API и проверяет отметку каждого результата', async () => {
    const request = vi.mocked(getEvents);
    request.mockReset();
    request.mockResolvedValueOnce({
      items: [
        event({ id: 1, specialGroupId: 2 }),
        event({ id: 2, specialGroupId: 3 }),
        event({ id: 3, specialGroupId: null }),
      ],
      total: 3,
      page: 1,
      limit: 100,
    });
    const result = await findMatchingEvents({ ...preferences, specialGroupId: 2 });
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ specialGroupId: 2 }), undefined);
    expect(result.items.map(({ id }) => id)).toEqual([1]);
  });
});
