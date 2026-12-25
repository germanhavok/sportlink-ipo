import type { ILngLat } from '@/shared/ui/YandexMap';

/** Центр Москвы в порядке Яндекс Карт: долгота, широта. Центр карты, пока нет геолокации и меток. */
export const MOSCOW_CENTER: ILngLat = [37.6173, 55.7558];

export const DEFAULT_MAP_ZOOM = 10;
export const USER_LOCATION_ZOOM = 13;

/** Координаты мероприятия пригодны для метки: оба числа конечные и в допустимых границах. */
export const isValidCoordinate = (latitude: unknown, longitude: unknown): boolean =>
  typeof latitude === 'number' &&
  typeof longitude === 'number' &&
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  Math.abs(latitude) <= 90 &&
  Math.abs(longitude) <= 180 &&
  !(latitude === 0 && longitude === 0);

/** Точка в порядке API: широта, долгота. */
export interface IGeoPoint {
  lat: number;
  lng: number;
}

const NEAR_PRECISION = 4;

/**
 * Параметр `near=lat,lng` для поиска рядом. Точность ~10 м: этого хватает для расстояния,
 * а мелкие колебания геолокации не плодят новые запросы.
 */
export const toNearParam = ({ lat, lng }: IGeoPoint): string =>
  `${lat.toFixed(NEAR_PRECISION)},${lng.toFixed(NEAR_PRECISION)}`;

/** «1,2 км», «1 км», «0,3 км»: до десятой, с десятичной запятой и без «,0» — как в причинах рекомендаций. */
export const formatDistanceKm = (km: number): string => {
  const rounded = Math.round(km * 10) / 10;
  return `${String(rounded).replace('.', ',')} км`;
};
