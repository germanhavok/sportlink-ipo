import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';

/** Ограничение `search` в `GET /api/v1/sports`. */
export const SPORTS_SEARCH_MAX_LENGTH = 60;

type ISearchParamValue = string | string[] | undefined;

const firstValue = (value: ISearchParamValue): string | undefined => (Array.isArray(value) ? value[0] : value);

/** Поисковый запрос каталога видов спорта из query-строки (до 60 символов). */
export const parseSportsSearch = (searchParams: Record<string, ISearchParamValue>): string =>
  (firstValue(searchParams.search) ?? '').trim().slice(0, SPORTS_SEARCH_MAX_LENGTH);

/** Ссылка на каталог видов спорта с поиском (пустой запрос не добавляется). */
export const getSportsListUrl = (search: string): string => {
  const trimmedSearch = search.trim();
  if (trimmedSearch === '') {
    return ERoutesEnum.Sports;
  }

  return `${ERoutesEnum.Sports}?${new URLSearchParams({ search: trimmedSearch }).toString()}`;
};
