import type { IListedEvent } from '@/shared/api/events/model/types';
import type { ISport } from '@/shared/api/sports/model/types';
import { ERoutesEnum, getEventRoute, getOrganizationRoute, getSportRoute } from '@/shared/lib/constants/routesEnum';
import { formatDateTime } from '@/shared/lib/event-time';

/** Сколько находок каждого вида показываем в подсказках: остальное — по ссылке «Все …». */
export const SEARCH_LIMITS = { events: 4, organizations: 3, sports: 3 } as const;

export type ISearchSourceId = 'events' | 'organizations' | 'sports';

export interface ISearchItem {
  id: string;
  title: string;
  description?: string;
  href: string;
  /** Переход в каталог со всеми совпадениями, а не к конкретной находке. */
  isAction?: boolean;
}

export interface ISearchGroup {
  id: ISearchSourceId | 'catalog';
  title: string;
  items: ISearchItem[];
}

/** Состояние одного источника поиска — ровно то, что нужно для групп и статуса. */
export interface ISearchSource<T> {
  data: T[] | undefined;
  isPending: boolean;
  isError: boolean;
}

export interface ISearchSources {
  events: ISearchSource<Pick<IListedEvent, 'id' | 'title' | 'startsAt' | 'locationType' | 'location'>>;
  organizations: ISearchSource<{ id: number; name: string; city?: string | null }>;
  sports: ISearchSource<Pick<ISport, 'id' | 'name'>>;
}

const SOURCE_NAMES: Record<ISearchSourceId, string> = {
  events: 'мероприятия',
  organizations: 'организации',
  sports: 'виды спорта',
};

const getCatalogHref = (route: string, search: string) => `${route}?${new URLSearchParams({ search })}`;

/** Каталог мероприятий списком за всё время: Enter в поле без выбранной находки ведёт сюда. */
export const getAllEventsHref = (search: string) => `${getCatalogHref(ERoutesEnum.Events, search)}&view=list&range=all`;

export const getAllOrganizationsHref = (search: string) => getCatalogHref(ERoutesEnum.Organizations, search);

type ISearchEvent = NonNullable<ISearchSources['events']['data']>[number];

const describeEvents = (events: ISearchEvent[], timeZone: string | undefined): ISearchItem[] =>
  events.map((item) => ({
    id: `event-${item.id}`,
    title: item.title,
    description: [
      formatDateTime(item.startsAt, { timeZone, mode: 'event', locationType: item.locationType }),
      item.locationType === 'online' ? 'Онлайн' : item.location || 'Место уточняется',
    ]
      .filter(Boolean)
      .join(' · '),
    href: getEventRoute(item.id),
  }));

export interface IBuildSearchGroupsParams {
  search: string;
  sources: ISearchSources;
  /** Пояс браузера: онлайн-встречи показываем в нём, офлайн — по Москве с «у вас …». До гидратации — Москва. */
  timeZone: string | undefined;
}

/**
 * Собирает группы подсказок только из настоящих ответов API: группа без находок не показывается.
 * Если ничего не нашлось и все источники ответили, остаётся группа «Искать в каталоге» —
 * каталог ищет и по прошедшим встречам, поэтому человек не упирается в тупик.
 */
export const buildSearchGroups = ({ search, sources, timeZone }: IBuildSearchGroupsParams): ISearchGroup[] => {
  const events = describeEvents((sources.events.data ?? []).slice(0, SEARCH_LIMITS.events), timeZone);
  const organizations = (sources.organizations.data ?? []).slice(0, SEARCH_LIMITS.organizations).map((item) => ({
    id: `organization-${item.id}`,
    title: item.name,
    description: item.city || 'Город не указан',
    href: getOrganizationRoute(item.id),
  }));
  const sports = (sources.sports.data ?? []).slice(0, SEARCH_LIMITS.sports).map((item) => ({
    id: `sport-${item.id}`,
    title: item.name,
    href: getSportRoute(item.id),
  }));
  const allEvents: ISearchItem = {
    id: 'events-all',
    title: 'Все мероприятия по запросу',
    href: getAllEventsHref(search),
    isAction: true,
  };
  const allOrganizations: ISearchItem = {
    id: 'organizations-all',
    title: 'Все организации по запросу',
    href: getAllOrganizationsHref(search),
    isAction: true,
  };

  const groups: ISearchGroup[] = [];
  if (events.length > 0) groups.push({ id: 'events', title: 'Мероприятия', items: [...events, allEvents] });
  if (organizations.length > 0) {
    groups.push({ id: 'organizations', title: 'Организации', items: [...organizations, allOrganizations] });
  }
  if (sports.length > 0) groups.push({ id: 'sports', title: 'Виды спорта', items: sports });

  const isSettled = Object.values(sources).every((source) => !source.isPending);
  const hasAnswer = Object.values(sources).some((source) => !source.isError);
  if (groups.length === 0 && isSettled && hasAnswer) {
    groups.push({ id: 'catalog', title: 'Искать в каталоге', items: [allEvents, allOrganizations] });
  }
  return groups;
};

/** Количество настоящих находок без ссылок «Все …». */
export const countSearchResults = (groups: ISearchGroup[]) =>
  groups.reduce((count, group) => count + group.items.filter((item) => !item.isAction).length, 0);

export type ISearchStatusTone = 'hint' | 'loading' | 'results' | 'empty' | 'error';

export interface ISearchStatus {
  tone: ISearchStatusTone;
  text: string;
  /** Есть источники с ошибкой — показываем «Повторить». */
  canRetry: boolean;
}

export interface IGetSearchStatusParams {
  search: string;
  isSearchable: boolean;
  isDebouncing: boolean;
  sources: ISearchSources;
  resultCount: number;
}

/** Текст живого региона над результатами: подсказка, загрузка, итог, пустой результат или ошибка. */
export const getSearchStatus = ({
  search,
  isSearchable,
  isDebouncing,
  sources,
  resultCount,
}: IGetSearchStatusParams): ISearchStatus => {
  if (!isSearchable) {
    return {
      tone: 'hint',
      text: 'Введите хотя бы 2 буквы: название встречи, организации или вида спорта.',
      canRetry: false,
    };
  }

  const entries = Object.entries(sources) as [ISearchSourceId, ISearchSources[ISearchSourceId]][];
  const failed = entries.filter(([, source]) => source.isError).map(([id]) => SOURCE_NAMES[id]);
  const isLoading = isDebouncing || entries.some(([, source]) => source.isPending);
  const failedText = failed.length > 0 ? ` Не загрузились: ${failed.join(', ')}.` : '';

  if (isLoading) {
    return {
      tone: 'loading',
      text: resultCount > 0 ? `Найдено: ${resultCount}. Ищем ещё…` : 'Ищем…',
      canRetry: false,
    };
  }
  if (failed.length === entries.length) {
    return { tone: 'error', text: 'Поиск сейчас не отвечает. Попробуйте ещё раз.', canRetry: true };
  }
  if (resultCount > 0) {
    return { tone: 'results', text: `Найдено: ${resultCount}.${failedText}`, canRetry: failed.length > 0 };
  }
  return {
    tone: failed.length > 0 ? 'error' : 'empty',
    text: `По запросу «${search}» ничего не нашли. Проверьте написание или откройте каталог.${failedText}`,
    canRetry: failed.length > 0,
  };
};
