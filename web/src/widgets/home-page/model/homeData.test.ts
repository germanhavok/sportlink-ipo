import type { IEvent } from '@/entities/event';
import type { ISport } from '@/shared/api/sports/model/types';
import { describe, expect, it, vi } from 'vitest';
import { getSportMotif, HOME_EVENTS_LIMIT, HOME_SPORTS_LIMIT, resolveHomeEvents, resolveHomeSports } from './homeData';

vi.mock('@/shared/api/client', () => ({ authApiClientNoAuth: {}, authApiClient: {} }));

const event = (id: number, maxParticipants: number | null = 10) =>
  ({
    id,
    title: `Событие ${id}`,
    location: 'Зал',
    format: 'open_group',
    registrationMode: 'application',
    startsAt: '2026-10-21T18:00:00+07:00',
    maxParticipants,
    sport: { id: 1, name: 'Йога' },
  }) as IEvent;

const sport = (id: number, name: string, isPopular = false) => ({ id, name, isPopular }) as ISport;

describe('данные главной страницы', () => {
  it('использует мероприятия бэкенда и ограничивает их количество', () => {
    const result = resolveHomeEvents([event(1), event(2), event(3), event(4)]);

    expect(result).toHaveLength(HOME_EVENTS_LIMIT);
    expect(result[0]).toMatchObject({
      id: 1,
      sportName: 'Йога',
      formatLabel: 'Общий сбор',
      registrationLabel: 'По заявке',
      participantsLabel: 'До 10 участников',
    });
  });

  it('подписывает мероприятие без лимита участников', () => {
    expect(resolveHomeEvents([event(1, null)])[0].participantsLabel).toBe('Без лимита участников');
  });

  it('не подменяет пустые или недоступные данные примерами', () => {
    expect(resolveHomeEvents(undefined)).toEqual([]);
    expect(resolveHomeEvents([])).toEqual([]);
    expect(resolveHomeSports(undefined)).toEqual([]);
    expect(resolveHomeSports([])).toEqual([]);
  });

  it('берёт виды спорта бэкенда и подбирает спортивный мотив', () => {
    const result = resolveHomeSports([1, 2, 3, 4, 5].map((id) => sport(id, id === 1 ? 'Шахматы' : 'Кёрлинг')));

    expect(result).toHaveLength(HOME_SPORTS_LIMIT);
    expect(result[0]).toMatchObject({ id: 1, name: 'Шахматы', motif: 'chess' });
    expect(getSportMotif('Кёрлинг')).toBe('activity');
  });

  it('ставит популярные виды спорта первыми, не теряя порядок справочника', () => {
    const result = resolveHomeSports([
      sport(1, 'Бадминтон'),
      sport(2, 'Футбол', true),
      sport(3, 'Шахматы'),
      sport(4, 'Бег', true),
    ]);

    expect(result.map(({ id }) => id)).toEqual([2, 4, 1, 3]);
  });
});
