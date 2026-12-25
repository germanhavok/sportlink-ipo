import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';

export const ORGANIZATIONS_PAGE_SIZE = 24;
export const ORGANIZATIONS_SEARCH_MAX_LENGTH = 100;

export interface IOrganizationsListParams {
  search: string;
  page: number;
}

type ISearchParamValue = string | string[] | undefined;

const firstValue = (value: ISearchParamValue): string | undefined => (Array.isArray(value) ? value[0] : value);

/** Параметры списка организаций из query-строки: поиск (до 100 символов) и номер страницы (от 1). */
export const parseOrganizationsListParams = (
  searchParams: Record<string, ISearchParamValue>,
): IOrganizationsListParams => {
  const search = (firstValue(searchParams.search) ?? '').trim().slice(0, ORGANIZATIONS_SEARCH_MAX_LENGTH);
  const rawPage = firstValue(searchParams.page) ?? '';
  const page = /^\d+$/.test(rawPage) ? Number(rawPage) : 1;

  return { search, page: Number.isSafeInteger(page) && page >= 1 ? page : 1 };
};

/** Ссылка на список организаций с поиском и страницей (параметры по умолчанию не добавляются). */
export const getOrganizationsListUrl = ({ search, page }: IOrganizationsListParams): string => {
  const query = new URLSearchParams();
  const trimmedSearch = search.trim();
  if (trimmedSearch !== '') {
    query.set('search', trimmedSearch);
  }
  if (page > 1) {
    query.set('page', String(page));
  }

  const queryString = query.toString();
  return queryString ? `${ERoutesEnum.Organizations}?${queryString}` : ERoutesEnum.Organizations;
};

/** Число страниц списка (минимум 1, чтобы «Страница 1 из 1» показывалась и для пустого результата). */
export const getTotalPages = (total: number, limit: number): number =>
  Math.max(1, Math.ceil(total / Math.max(1, limit)));
