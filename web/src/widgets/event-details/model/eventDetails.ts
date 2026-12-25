import {
  getEventStatusView,
  JOIN_STATE_LABELS,
  SKILL_LEVEL_LABELS,
  type IEventDto,
  type IJoinState,
  type IStatusView,
} from '@/entities/event';

/** Источник карточки: кроме статуса и начала, поля могут отсутствовать (например, у записи календаря). */
type IEventSource = Pick<IEventDto, 'status' | 'startsAt'> & Partial<Omit<IEventDto, 'status' | 'startsAt'>>;

export const PRIVATE_INFO_HINT = 'Откроется после подтверждения записи';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const endTime = (event: Pick<IEventSource, 'startsAt' | 'endsAt'>): number =>
  new Date(event.endsAt ?? event.startsAt).getTime();

const hasStarted = (event: Pick<IEventSource, 'startsAt'>, now: Date): boolean =>
  new Date(event.startsAt).getTime() <= now.getTime();

const isActual = (event: Pick<IEventSource, 'status' | 'startsAt' | 'endsAt'>, now: Date): boolean =>
  event.status === 'published' && endTime(event) > now.getTime();

/** Статус для шапки: отмена и модерация, «прошло», «уже идёт», иначе состояние записи. */
export const getEventHeaderStatus = (event: IEventSource, now: Date = new Date()): IStatusView => {
  const joinState: IJoinState | undefined =
    event.joinState ?? (event.allowLateJoin && hasStarted(event, now) ? 'started_late_join_open' : undefined);
  const view = getEventStatusView({ ...event, endsAt: event.endsAt ?? null, joinState }, now);
  if (event.status !== 'published' || !joinState || joinState === 'started_late_join_open' || !isActual(event, now)) {
    return view;
  }
  return { ...view, text: JOIN_STATE_LABELS[joinState], tone: joinState === 'open' ? 'success' : 'neutral' };
};

/** «Любитель — Опытный»; один уровень — как есть, нет границ — «Любой уровень». */
export const formatEventLevel = (
  levelMin: IEventDto['levelMin'] | undefined,
  levelMax: IEventDto['levelMax'] | undefined,
): string => {
  const min = levelMin ? SKILL_LEVEL_LABELS[levelMin] : null;
  const max = levelMax ? SKILL_LEVEL_LABELS[levelMax] : null;
  if (min && max) return min === max ? min : `${min} — ${max}`;
  if (min) return `от уровня «${min}»`;
  if (max) return `до уровня «${max}»`;
  return 'Любой уровень';
};

/** «2 ч», «1 ч 30 мин», «45 мин»; без конца или с неверным интервалом — null. */
export const formatEventDuration = (startsAt: string, endsAt: string | null | undefined): string | null => {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - new Date(startsAt).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const total = Math.round(ms / MINUTE);
  const days = Math.floor(total / (DAY / MINUTE));
  const hours = Math.floor((total % (DAY / MINUTE)) / 60);
  const minutes = total % 60;
  return [days && `${days} д`, hours && `${hours} ч`, minutes && `${minutes} мин`].filter(Boolean).join(' ');
};

/** «8 из 10»; без лимита — «8, без лимита». */
export const formatParticipantsCount = (count: number | null | undefined, max: number | null | undefined): string => {
  const taken = count ?? 0;
  return max == null ? `${taken}, без лимита` : `${taken} из ${max}`;
};

export type IPrivateInfoView = { kind: 'shown'; text: string } | { kind: 'hint'; text: string } | { kind: 'none' };

/**
 * Сервер отдаёт privateInfo только автору и подтверждённым. Пустое поле у того, кто доступ уже имеет
 * (подтверждённый или автор), — не повод обещать доступ «после подтверждения». `pendingCount` для этого
 * не годится: сервер присылает его всем, не-автору — 0. Подсказка остальным — пока можно записаться:
 * мероприятие опубликовано и не закончилось.
 */
export const getPrivateInfoView = (
  event: Pick<IEventSource, 'status' | 'startsAt' | 'endsAt' | 'privateInfo'> & {
    myParticipation?: Pick<NonNullable<IEventDto['myParticipation']>, 'status'> | null;
    organizer?: Pick<IEventDto['organizer'], 'id'>;
  },
  now: Date = new Date(),
  viewerId: number | null = null,
): IPrivateInfoView => {
  const text = event.privateInfo?.trim();
  if (text) return { kind: 'shown', text };
  const isAuthor = viewerId !== null && event.organizer?.id === viewerId;
  const hasAccess = event.myParticipation?.status === 'confirmed' || isAuthor;
  if (hasAccess) return { kind: 'none' };
  return isActual(event, now) ? { kind: 'hint', text: PRIVATE_INFO_HINT } : { kind: 'none' };
};

/** Ссылка на маршрут в Яндекс.Картах до точки назначения; откуда — спросит сама карта. */
export const getRouteUrl = (lat: number, lng: number): string =>
  `https://yandex.ru/maps/?rtext=~${lat},${lng}&rtt=auto`;

type IEventSportSource = { sport?: Partial<Pick<NonNullable<IEventDto['sport']>, 'name' | 'isAdminDefined'>> | null };

/** Свой вариант — только при явном `isAdminDefined: false`: без вида спорта подпись не строится. */
export const isCustomEventSport = (event: IEventSportSource): boolean => event.sport?.isAdminDefined === false;

/** Свой вид спорта подписан «Другое: Падел», справочный — по названию. */
export const getEventSportLabel = (event: IEventSportSource): string => {
  const name = event.sport?.name;
  if (!name) return '';
  return isCustomEventSport(event) ? `Другое: ${name}` : name;
};

export interface IEventConditionItem {
  key: 'level' | 'beginnerFriendly' | 'age' | 'equipment' | 'prizes' | 'conditions';
  label: string;
  value: string;
  /** Для «Что взять»: отдельные предметы, value — они же через запятую. */
  list?: string[];
}

const formatAge = (minAge: number | null | undefined, maxAge: number | null | undefined): string | null => {
  if (minAge != null && maxAge != null) return minAge === maxAge ? `${minAge} лет` : `${minAge}–${maxAge} лет`;
  if (minAge != null) return `от ${minAge} лет`;
  if (maxAge != null) return `до ${maxAge} лет`;
  return null;
};

/** Условия участия в порядке показа; пустые пункты опускаются. */
export const getEventConditionItems = (
  event: Partial<
    Pick<
      IEventDto,
      'levelMin' | 'levelMax' | 'beginnerFriendly' | 'minAge' | 'maxAge' | 'equipment' | 'prizes' | 'conditions'
    >
  >,
): IEventConditionItem[] => {
  const items: IEventConditionItem[] = [
    { key: 'level', label: 'Уровень', value: formatEventLevel(event.levelMin, event.levelMax) },
  ];
  if (event.beginnerFriendly) items.push({ key: 'beginnerFriendly', label: 'Новичкам', value: 'Подходит новичкам' });
  const age = formatAge(event.minAge, event.maxAge);
  if (age) items.push({ key: 'age', label: 'Возраст', value: age });
  const equipment = (event.equipment ?? []).map((item) => item.trim()).filter(Boolean);
  if (equipment.length) {
    items.push({ key: 'equipment', label: 'Что взять', value: equipment.join(', '), list: equipment });
  }
  if (event.prizes?.trim()) items.push({ key: 'prizes', label: 'Призы', value: event.prizes.trim() });
  if (event.conditions?.trim()) items.push({ key: 'conditions', label: 'Условия', value: event.conditions.trim() });
  return items;
};
