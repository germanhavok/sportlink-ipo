import type { IActivityFormat, IRegistrationMode } from '@/entities/event';
import type { IEventsPeriodQuery } from '@/shared/api/events/model/types';
import { getMonthGridRange, getShortPeriodRange, toDayKey } from './month';

/** «Анонс» — мероприятия, которые ещё не начались; «Архив» — уже начавшиеся. */
export type ICalendarScope = 'announce' | 'archive';
export type ICalendarView = 'month' | 'list' | 'day' | 'week';

export type IEventsMode = 'list' | 'calendar' | 'map';

/** «Ближе ко мне» — порядок списка по расстоянию; работает, только когда известно место человека. */
export type ICalendarSort = 'distance';

export interface ICalendarFilters {
  search: string;
  specialGroupId: string;
  sportId: string;
  format: '' | IActivityFormat;
  registrationMode: '' | IRegistrationMode;
  locationType: '' | NonNullable<IEventsPeriodQuery['locationType']>;
  /** «Для новичков»: `'true'` — только мероприятия, которые подходят новичкам. */
  beginnerFriendly: '' | 'true';
}

export const EMPTY_CALENDAR_FILTERS: ICalendarFilters = {
  search: '',
  specialGroupId: '',
  sportId: '',
  format: '',
  registrationMode: '',
  locationType: '',
  beginnerFriendly: '',
};

export interface ICalendarUrlState {
  filters: ICalendarFilters;
  scope: ICalendarScope;
  mode: IEventsMode;
  view?: ICalendarView;
  month?: string;
  date?: string;
  sort?: ICalendarSort;
}

interface ISearchParams {
  get: (name: string) => string | null;
}

const oneOf = <const T extends string>(value: string | null, allowed: readonly T[], fallback: T): T =>
  allowed.find((item) => item === value) ?? fallback;

const parseSportId = (value: string | null) =>
  value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? value : '';

const parseMonth = (value: string | null) =>
  value && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : undefined;

const parseDate = (value: string | null) => {
  if (!value || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && toDayKey(date) === value ? value : undefined;
};

/** Восстанавливает фильтры и вид из URL, отбрасывая некорректные значения. Без режима выбирает список. */
export const parseCalendarSearchParams = (
  params: ISearchParams,
  defaultScope: ICalendarScope = 'announce',
): ICalendarUrlState => ({
  filters: {
    search: params.get('search') ?? '',
    specialGroupId: parseSportId(params.get('specialGroupId')),
    sportId: parseSportId(params.get('sportId')),
    format: oneOf(
      params.get('format'),
      ['', 'open_group', 'player_game', 'head_to_head', 'coached_session', 'team'],
      '',
    ),
    registrationMode: oneOf(params.get('registrationMode'), ['', 'free', 'application'], ''),
    locationType: oneOf(params.get('locationType'), ['', 'offline', 'online'], ''),
    beginnerFriendly: oneOf(params.get('beginnerFriendly'), ['', 'true'], ''),
  },
  scope: oneOf(params.get('scope'), ['announce', 'archive'], defaultScope),
  mode: oneOf(params.get('mode'), ['list', 'calendar', 'map'], 'list'),
  view: oneOf(params.get('view'), ['month', 'list', 'day', 'week', ''], '') || undefined,
  month: parseMonth(params.get('month')),
  ...(parseDate(params.get('date')) ? { date: parseDate(params.get('date')) } : {}),
  sort: oneOf(params.get('sort'), ['distance', ''], '') || undefined,
});

/** Записывает состояние календаря в URL, сохраняя посторонние параметры, включая ссылку на мероприятие. */
export const serializeCalendarSearchParams = (
  state: ICalendarUrlState,
  currentParams: string = '',
): URLSearchParams => {
  const params = new URLSearchParams(currentParams);
  for (const [key, value] of Object.entries(state.filters)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  params.set('scope', state.scope);
  params.set('mode', state.mode);
  if (state.view) params.set('view', state.view);
  else params.delete('view');
  if (state.month) params.set('month', state.month);
  else params.delete('month');
  if (state.date) params.set('date', state.date);
  else params.delete('date');
  if (state.sort) params.set('sort', state.sort);
  else params.delete('sort');
  return params;
};

/**
 * Строит запрос для месяца, дня или недели: анонс отрезает прошедшее, архив — будущее.
 * Диапазон покрывает полные календарные дни в часовом поясе браузера.
 * Возвращает `null`, если в периоде для режима заведомо ничего нет.
 * `near` (`lat,lng`) — «Ближе ко мне»: сервер сортирует по расстоянию, не отсекая дальние.
 */
export const buildPeriodQuery = (
  month: Date,
  scope: ICalendarScope,
  filters: ICalendarFilters,
  now: Date,
  near?: string,
  view: ICalendarView = 'month',
): IEventsPeriodQuery | null => {
  const range = view === 'day' || view === 'week' ? getShortPeriodRange(month, view) : getMonthGridRange(month);
  const rangeFrom = range.from;
  const rangeTo = range.to;
  const from = scope === 'announce' && now > rangeFrom ? now : rangeFrom;
  const to = scope === 'archive' && now < rangeTo ? now : rangeTo;
  if (from >= to) {
    return null;
  }

  return {
    from: from.toISOString(),
    to: to.toISOString(),
    search: filters.search.trim() || undefined,
    specialGroupId: filters.specialGroupId ? Number(filters.specialGroupId) : undefined,
    sportId: filters.sportId ? Number(filters.sportId) : undefined,
    format: filters.format || undefined,
    registrationMode: filters.registrationMode || undefined,
    locationType: filters.locationType || undefined,
    beginnerFriendly: filters.beginnerFriendly === 'true' ? true : undefined,
    ...(near ? { near, sort: 'distance' as const } : {}),
  };
};

export const hasActiveFilters = (filters: ICalendarFilters) =>
  Object.values(filters).some((value) => value.trim() !== '');
