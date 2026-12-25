import { MIN_DISTANCE_HALF_KM } from "./scoring.constants";
import { GeoPoint } from "./scoring.types";

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Расстояние по большому кругу между двумя точками, км. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) *
      Math.cos(toRadians(b.lat)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * `f_расст = 2^(−d / h)`, `h = max(2, R / 2)`: каждые полрадиуса
 * привлекательность падает вдвое.
 */
export function distanceFactor(distanceKm: number, radiusKm: number): number {
  const half = Math.max(MIN_DISTANCE_HALF_KM, radiusKm / 2);
  return 2 ** (-distanceKm / half);
}

/** «1 км от вас», «1,5 км от вас»: до 0,1 км, десятичная запятая, без «,0». */
export function formatDistanceReason(distanceKm: number): string {
  const rounded = Math.round(distanceKm * 10) / 10;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace(".", ",");
  return `${text} км от вас`;
}
