import type { IEvent } from '@/entities/event';
import { MOSCOW_CENTER } from '@/shared/lib/geo';
import { describe, expect, it } from 'vitest';
import { buildMapMarkers } from './mapMarkers';

const event = (id: number, patch: Partial<IEvent> = {}) =>
  ({
    id,
    title: `E${id}`,
    location: `Адрес ${id}`,
    latitude: 55.75,
    longitude: 37.61,
    locationType: 'offline',
    ...patch,
  }) as IEvent;

describe('buildMapMarkers', () => {
  it('исключает онлайн-мероприятия, даже если у них есть координаты', () => {
    const { markers } = buildMapMarkers([event(1), event(2, { locationType: 'online' })]);
    expect(markers).toHaveLength(1);
  });

  it('пропускает мероприятия без координат и не подставляет Москву', () => {
    const { markers, withoutCoordinates } = buildMapMarkers([
      event(1, { latitude: null, longitude: null }),
      event(2, { latitude: undefined, longitude: undefined }),
      event(3, { latitude: 95, longitude: 37 }),
    ]);
    expect(markers).toEqual([]);
    expect(withoutCoordinates.map((item) => item.id)).toEqual([1, 2, 3]);
  });

  it('метка стоит в координатах API в порядке «долгота, широта»', () => {
    const { markers } = buildMapMarkers([event(1, { latitude: 59.93, longitude: 30.33 })]);
    expect(markers[0].coordinates).toEqual([30.33, 59.93]);
  });

  it('объединяет мероприятия одной точки в одну метку со счётчиком', () => {
    const { markers, places } = buildMapMarkers([event(1), event(2), event(3, { latitude: 55.8 })]);
    expect(markers).toHaveLength(2);
    expect(markers[0].title).toContain('· 2');
    expect(places.get(markers[0].id)?.events).toHaveLength(2);
  });

  it('без locationType (старый API) считает мероприятие офлайн', () => {
    expect(buildMapMarkers([event(1, { locationType: undefined })]).markers).toHaveLength(1);
  });
});

describe('MOSCOW_CENTER', () => {
  it('центр по умолчанию — Москва: долгота, широта', () => {
    expect(MOSCOW_CENTER).toEqual([37.6173, 55.7558]);
  });
});
