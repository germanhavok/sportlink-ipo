import type { IEvent } from '@/entities/event';
import { isValidCoordinate } from '@/shared/lib/geo';
import type { IYandexMapMarker } from '@/shared/ui/YandexMap';

export interface IMapPlace {
  /** Ключ точки: координаты, округлённые до ~1 м. */
  key: string;
  events: IEvent[];
}

export interface IMapMarkers {
  markers: IYandexMapMarker[];
  places: Map<string, IMapPlace>;
  /** Офлайн-мероприятия, у которых нет координат: на карте их нет, но в списке они остаются. */
  withoutCoordinates: IEvent[];
}

/** Онлайн — только явный `locationType: 'online'`; мероприятия без поля (старый API) считаются офлайн. */
export const isOnlineEvent = (event: Pick<IEvent, 'locationType'>) => event.locationType === 'online';

const coordinateKey = (latitude: number, longitude: number) => `${latitude.toFixed(5)},${longitude.toFixed(5)}`;

/**
 * Метки карты по координатам мероприятий: онлайн исключены, без координат — пропущены,
 * мероприятия в одной точке собраны в одну метку со счётчиком.
 */
export const buildMapMarkers = (events: IEvent[]): IMapMarkers => {
  const places = new Map<string, IMapPlace>();
  const withoutCoordinates: IEvent[] = [];

  for (const event of events) {
    if (isOnlineEvent(event)) continue;
    const { latitude, longitude } = event;
    if (!isValidCoordinate(latitude, longitude)) {
      withoutCoordinates.push(event);
      continue;
    }
    const key = coordinateKey(latitude as number, longitude as number);
    const place = places.get(key);
    if (place) place.events.push(event);
    else places.set(key, { key, events: [event] });
  }

  const markers = [...places.values()].map<IYandexMapMarker>(({ key, events: placeEvents }) => {
    const [first] = placeEvents;
    return {
      id: key,
      coordinates: [first.longitude as number, first.latitude as number],
      title: placeEvents.length > 1 ? `${first.location} · ${placeEvents.length}` : first.location,
    };
  });

  return { markers, places, withoutCoordinates };
};
