import type { IErrorResponse } from './authServiceSchemas';

export const DEFAULT_API_ERROR_MESSAGE = 'Не удалось выполнить запрос. Попробуйте ещё раз.';
export const NETWORK_ERROR_MESSAGE = 'Нет связи с сервером. Проверьте подключение к интернету и попробуйте ещё раз.';

const STATUS_FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Проверьте правильность заполнения полей.',
  401: 'Нужно войти в аккаунт.',
  403: 'У вашего аккаунта нет доступа к этому разделу.',
  404: 'Ничего не найдено.',
  409: 'Такие данные уже используются.',
  429: 'Слишком много попыток. Подождите немного и попробуйте снова.',
};

const SERVER_ERROR_MESSAGE = 'Сервис временно недоступен. Попробуйте позже.';

export interface IApiErrorParams {
  status: number;
  message: string;
  details?: string[];
  body?: unknown;
}

/**
 * Ошибка ответа бэкенда. Бросается из `handleTanstackApiResponse`, поэтому в `useQuery`/`useMutation`
 * всегда приходит экземпляр `Error` с HTTP-статусом и человекочитаемым сообщением.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly details: string[];
  readonly body: unknown;

  constructor({ status, message, details = [], body }: IApiErrorParams) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.body = body;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Проверяет, что значение похоже на `ErrorResponseDto` (`message` — строка). */
export const isErrorResponse = (value: unknown): value is IErrorResponse =>
  isRecord(value) && typeof value.message === 'string' && typeof value.statusCode === 'number';

const getStatusFallbackMessage = (status: number): string => {
  if (status >= 500) {
    return SERVER_ERROR_MESSAGE;
  }

  return STATUS_FALLBACK_MESSAGES[status] ?? DEFAULT_API_ERROR_MESSAGE;
};

/**
 * Собирает `ApiError` из HTTP-статуса и тела ответа. Понимает контрактный `ErrorResponseDto`, а также
 * стандартный формат NestJS, где `message` может быть массивом строк валидации.
 */
export const createApiError = (status: number, body: unknown): ApiError => {
  if (isRecord(body)) {
    const details = isStringArray(body.details) ? body.details : [];

    if (typeof body.message === 'string' && body.message.trim() !== '') {
      return new ApiError({ status, message: body.message, details, body });
    }

    if (isStringArray(body.message) && body.message.length > 0) {
      return new ApiError({
        status,
        message: getStatusFallbackMessage(status),
        details: details.length > 0 ? details : body.message,
        body,
      });
    }
  }

  return new ApiError({ status, message: getStatusFallbackMessage(status), body });
};

/** HTTP-статус ошибки запроса или `undefined`, если ошибка не связана с ответом сервера. */
export const getApiErrorStatus = (error: unknown): number | undefined => {
  if (error instanceof ApiError) {
    return error.status;
  }

  if (isErrorResponse(error)) {
    return error.statusCode;
  }

  return undefined;
};

/** Человекочитаемое сообщение для пользователя из любой ошибки запроса. */
export const getApiErrorMessage = (error: unknown, fallback: string = DEFAULT_API_ERROR_MESSAGE): string => {
  if (error instanceof ApiError) {
    return error.message.trim() !== '' ? error.message : fallback;
  }

  if (isErrorResponse(error)) {
    return error.message.trim() !== '' ? error.message : fallback;
  }

  // fetch бросает TypeError, когда сервер недоступен или нет сети
  if (error instanceof TypeError) {
    return NETWORK_ERROR_MESSAGE;
  }

  return fallback;
};

/** Сообщения валидации по полям (`details` из `ErrorResponseDto`), без дубликатов. */
export const getApiErrorDetails = (error: unknown): string[] => {
  let details: string[] = [];

  if (error instanceof ApiError) {
    details = error.details;
  } else if (isErrorResponse(error) && error.details) {
    details = error.details;
  }

  return Array.from(new Set(details.filter((detail) => detail.trim() !== '')));
};

const MAX_QUERY_RETRIES = 2;

/**
 * Политика повторов для `useQuery`: ошибки клиента (4xx) не повторяем — повтор не поможет
 * (например, 404 «организация не найдена»), сетевые сбои и 5xx — повторяем до двух раз.
 */
export const shouldRetryRequest = (failureCount: number, error: unknown): boolean => {
  const status = getApiErrorStatus(error);
  if (status !== undefined && status >= 400 && status < 500) {
    return false;
  }

  return failureCount < MAX_QUERY_RETRIES;
};
