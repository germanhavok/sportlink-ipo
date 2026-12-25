import { createApiError } from './errors';

/** Минимальная форма результата `openapi-fetch`, общая для типизированных и нетипизированных клиентов. */
export interface IApiFetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

export const handleInternalApiResponse = <T, E>({ response, data, error }: IApiFetchResult<unknown>) => {
  if (!response.ok) {
    return {
      response,
      data: undefined,
      error: error as E,
    };
  }

  return {
    response,
    data: data as T,
    error: undefined,
  };
};

/**
 * Возвращает данные успешного ответа или бросает `ApiError` (HTTP-статус + сообщение из `ErrorResponseDto`).
 * Для типизированных клиентов тип данных выводится из OpenAPI-схемы автоматически.
 */
export const handleTanstackApiResponse = <T>({ data, error, response }: IApiFetchResult<T>): T => {
  if (!response.ok) {
    throw createApiError(response.status, error);
  }

  return data as T;
};
