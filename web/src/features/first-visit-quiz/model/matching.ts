import { getEvents } from '@/shared/api/events/api/getEvents';
import type { IGetEventsQuery, IListedEvent } from '@/shared/api/events/model/types';
import type { ISportInterest, IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { formatDateTime, MOSCOW_TIME_ZONE } from '@/shared/lib/event-time';

type ILevel = NonNullable<ISportInterest['level']>;

export interface IMatchingPreferences {
  sportIds: number[];
  levels: Record<number, ILevel>;
  preferredTimeRanges: IWeeklyTimeRange[];
  radiusKm: number | null;
  age: number | null;
  locationType: 'any' | 'offline' | 'online';
  registrationMode: 'any' | 'free' | 'application';
  beginnerFriendly: boolean;
  specialGroupId: number | null;
  near?: string;
}

const LEVEL_ORDER: Record<ILevel, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const WEEK_MINUTES = 7 * 24 * 60;

/** Проверяет пересечение встречи с удобным временем в минутах недели по Москве, включая переход воскресенья. */
export const matchesPreferredTime = (event: IListedEvent, ranges: IWeeklyTimeRange[]): boolean => {
  const start = new Date(event.startsAt).getTime();
  if (!Number.isFinite(start) || ranges.length === 0) return false;
  const moscow = formatDateTime(event.startsAt, { timeZone: MOSCOW_TIME_ZONE, mode: 'input' });
  const day = new Date(`${moscow.slice(0, 10)}T00:00:00Z`).getUTCDay();
  const from = ((day + 6) % 7) * 1440 + Number(moscow.slice(11, 13)) * 60 + Number(moscow.slice(14, 16));
  const end = event.endsAt ? new Date(event.endsAt).getTime() : start;
  const duration = Math.max(1, Number.isFinite(end) ? (end - start) / 60000 : 1);
  if (duration >= WEEK_MINUTES) return true;
  const to = from + duration;
  return ranges.some((range) =>
    to <= WEEK_MINUTES
      ? from < range.to && to > range.from
      : (from < range.to && WEEK_MINUTES > range.from) || (0 < range.to && to - WEEK_MINUTES > range.from),
  );
};

/** Исключает встречи другого спорта и встречи, нарушающие известные ограничения; неизвестный возраст не считается совпадением. */
export const matchesEvent = (event: IListedEvent, preferences: IMatchingPreferences, now = Date.now()): boolean => {
  const startsAt = new Date(event.startsAt).getTime();
  if (event.status !== 'published' || !Number.isFinite(startsAt) || startsAt <= now) return false;
  if (!preferences.sportIds.includes(event.sportId)) return false;
  if (preferences.specialGroupId !== null && event.specialGroupId !== preferences.specialGroupId) return false;
  const { age, levels, locationType, registrationMode, beginnerFriendly, near, radiusKm } = preferences;
  if (age !== null && ((event.minAge !== null && age < event.minAge) || (event.maxAge !== null && age > event.maxAge)))
    return false;
  const level = levels[event.sportId];
  if (
    level &&
    ((event.levelMin && LEVEL_ORDER[level] < LEVEL_ORDER[event.levelMin]) ||
      (event.levelMax && LEVEL_ORDER[level] > LEVEL_ORDER[event.levelMax]))
  )
    return false;
  if (locationType !== 'any' && event.locationType !== locationType) return false;
  if (registrationMode !== 'any' && event.registrationMode !== registrationMode) return false;
  if (beginnerFriendly && !event.beginnerFriendly) return false;
  if (
    near &&
    radiusKm !== null &&
    event.locationType === 'offline' &&
    (typeof event.distanceKm !== 'number' ||
      !Number.isFinite(event.distanceKm) ||
      event.distanceKm < 0 ||
      event.distanceKm > radiusKm)
  )
    return false;
  return true;
};

/** Читает до 500 ближайших публичных встреч и возвращает три строгих совпадения, предпочитая удобное время. Запрос отменяется сигналом React Query. */
export const findMatchingEvents = async (preferences: IMatchingPreferences, signal?: AbortSignal) => {
  const query: IGetEventsQuery = {
    scope: 'upcoming',
    sort: 'startsAt',
    limit: 100,
    sportId: preferences.sportIds.length === 1 ? preferences.sportIds[0] : undefined,
    locationType: preferences.locationType === 'any' ? undefined : preferences.locationType,
    registrationMode: preferences.registrationMode === 'any' ? undefined : preferences.registrationMode,
    beginnerFriendly: preferences.beginnerFriendly || undefined,
    specialGroupId: preferences.specialGroupId ?? undefined,
    near: preferences.near,
  };
  const matches = new Map<number, IListedEvent>();
  let scanned = 0;
  let total = 0;
  for (let page = 1; page <= 5; page += 1) {
    const response = await getEvents({ ...query, page }, signal);
    total = response.total;
    scanned += response.items.length;
    response.items.forEach((event) => {
      if (matchesEvent(event, preferences)) matches.set(event.id, event);
    });
    if (matches.size >= 3 || response.items.length < 100 || scanned >= total) break;
  }
  return {
    items: [...matches.values()]
      .sort(
        (a, b) =>
          Number(matchesPreferredTime(b, preferences.preferredTimeRanges)) -
            Number(matchesPreferredTime(a, preferences.preferredTimeRanges)) ||
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
      )
      .slice(0, 3),
    isTruncated: scanned >= 500 && scanned < total,
  };
};
