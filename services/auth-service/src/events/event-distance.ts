/** Вычисляет расстояние по сфере в километрах, включая точки у линии перемены дат. */
export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number | null; longitude: number | null },
): number | null {
  if (b.latitude === null || b.longitude === null) return null;
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
