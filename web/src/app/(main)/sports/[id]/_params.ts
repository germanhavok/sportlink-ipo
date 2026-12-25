import type { IGetEventsQuery } from '@/shared/api/events/model/types';
import type { IGetPublicOrganizationsParams } from '@/shared/api/organizations/model/types';

/** Сколько организаций показывать на странице вида спорта. */
export const SPORT_PAGE_LIST_LIMIT = 6;

/** Мероприятий на странице: делится на 1, 2 и 3 колонки сетки без неполных рядов. */
export const SPORT_EVENTS_PAGE_SIZE = 12;

/** Номер страницы из `?page=`: целое число от 1, иначе первая страница. */
export const parseSportEventsPage = (value: string | null): number => {
  const page = Number(value ?? '1');
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
};

/** Параметры списка мероприятий: предстоящие опубликованные мероприятия вида спорта, страница с сервера. */
export const getSportEventsParams = (sportId: number, page: number): IGetEventsQuery => ({
  sportId,
  page,
  limit: SPORT_EVENTS_PAGE_SIZE,
  sort: 'startsAt',
  scope: 'upcoming',
});

/** Параметры блока «Организации»: одобренные организации, которые занимаются видом спорта. */
export const getSportOrganizationsParams = (sportId: number): IGetPublicOrganizationsParams => ({
  sportId,
  limit: SPORT_PAGE_LIST_LIMIT,
});
