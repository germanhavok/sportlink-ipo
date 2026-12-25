export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;

export interface PageRequest {
  page: number;
  limit: number;
}

export interface Page<T> {
  items: T[];
  total: number;
}

/**
 * Возвращает параметры страницы с подстановкой значений по умолчанию
 * (`page = 1`, `limit = 20`) для отсутствующих полей запроса.
 */
export function toPageRequest(query: {
  page?: number;
  limit?: number;
}): PageRequest {
  return {
    page: query.page ?? DEFAULT_PAGE,
    limit: query.limit ?? DEFAULT_LIMIT,
  };
}

export function pageOffset({ page, limit }: PageRequest): number {
  return (page - 1) * limit;
}
