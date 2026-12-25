/** Карточек на странице: делится на 1, 2 и 3 колонки сетки без неполных рядов. */
export const EVENTS_PAGE_SIZE = 12;

export { getPageTokens, type IPageToken } from '@/shared/lib/pagination';

export const getPageCount = (total: number, pageSize = EVENTS_PAGE_SIZE) => Math.max(1, Math.ceil(total / pageSize));

export const sliceAtPage = <T>(items: T[], page: number, pageSize = EVENTS_PAGE_SIZE) =>
  items.slice((page - 1) * pageSize, page * pageSize);
