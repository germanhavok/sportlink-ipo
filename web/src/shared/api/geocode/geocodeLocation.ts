import { env } from '@/shared/lib/env';
import type { ILngLat } from '@/shared/ui/YandexMap';

const GEOCODER_URL = 'https://geocode-maps.yandex.ru/1.x/';

export interface IGeocodeSuggestion {
  label: string;
  point: ILngLat;
}

interface IGeocoderFeature {
  GeoObject?: {
    name?: string;
    Point?: { pos?: string };
    metaDataProperty?: { GeocoderMetaData?: { text?: string } };
  };
}

interface IGeocoderResponse {
  response?: {
    GeoObjectCollection?: { featureMember?: IGeocoderFeature[] };
  };
}

const readPoint = (pos: string | undefined): ILngLat | null => {
  if (!pos) {
    return null;
  }
  const [lng, lat] = pos.split(' ').map(Number);
  return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null;
};

const readSuggestions = (data: IGeocoderResponse): IGeocodeSuggestion[] => {
  const members = data.response?.GeoObjectCollection?.featureMember ?? [];
  const suggestions: IGeocodeSuggestion[] = [];

  for (const member of members) {
    const object = member.GeoObject;
    const point = readPoint(object?.Point?.pos);
    const label = object?.metaDataProperty?.GeocoderMetaData?.text ?? object?.name;
    if (!point || !label) {
      continue;
    }
    suggestions.push({ label, point });
  }

  return suggestions;
};

const requestGeocoder = async (
  location: string,
  results: number,
  signal?: AbortSignal,
  extraParams: Record<string, string> = {},
): Promise<IGeocoderResponse> => {
  const apiKey = env.NEXT_PUBLIC_YANDEX_GEOCODER_API_KEY ?? env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY;
  if (!apiKey || !location.trim()) {
    return {};
  }

  const params = new URLSearchParams({
    apikey: apiKey,
    geocode: location,
    format: 'json',
    results: String(results),
    lang: 'ru_RU',
    ...extraParams,
  });
  const response = await fetch(`${GEOCODER_URL}?${params}`, { signal });
  if (!response.ok) {
    throw new Error(`Геокодер ответил ${response.status}`);
  }

  return (await response.json()) as IGeocoderResponse;
};

/**
 * Координаты адреса через HTTP Геокодер Яндекса (свой ключ, иначе ключ карт).
 * Возвращает `null`, если ключа нет или адрес не найден.
 */
export async function geocodeLocation(location: string, signal?: AbortSignal): Promise<ILngLat | null> {
  const suggestions = readSuggestions(await requestGeocoder(location, 1, signal));
  return suggestions[0]?.point ?? null;
}

/** До пяти вариантов адреса с подписью и точкой — для выбора в мастере. */
export async function suggestGeocode(location: string, signal?: AbortSignal): Promise<IGeocodeSuggestion[]> {
  return readSuggestions(await requestGeocoder(location, 5, signal)).slice(0, 5);
}

/**
 * Адрес точки — обратное геокодирование. Сначала ищет дом; если рядом домов нет
 * (парк, набережная), берёт ближайший объект любого вида. `null` — ничего не нашлось.
 */
export async function reverseGeocode([lng, lat]: ILngLat, signal?: AbortSignal): Promise<string | null> {
  const geocode = `${lng},${lat}`;
  const house = readSuggestions(await requestGeocoder(geocode, 1, signal, { kind: 'house' }))[0];
  if (house) {
    return house.label;
  }
  return readSuggestions(await requestGeocoder(geocode, 1, signal))[0]?.label ?? null;
}
