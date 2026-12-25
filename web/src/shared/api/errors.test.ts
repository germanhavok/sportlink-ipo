import { describe, expect, it } from 'vitest';
import {
  ApiError,
  createApiError,
  DEFAULT_API_ERROR_MESSAGE,
  getApiErrorDetails,
  getApiErrorMessage,
  getApiErrorStatus,
  isErrorResponse,
  NETWORK_ERROR_MESSAGE,
  shouldRetryRequest,
} from './errors';
import { handleInternalApiResponse, handleTanstackApiResponse } from './handleResponse';

const errorResponse = (statusCode: number, message: string, details?: string[]) => ({
  statusCode,
  error: 'Error',
  message,
  ...(details ? { details } : {}),
});

describe('createApiError', () => {
  it('берёт сообщение и details из ErrorResponseDto', () => {
    const error = createApiError(400, errorResponse(400, 'Некорректные данные', ['Логин слишком короткий']));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(400);
    expect(error.message).toBe('Некорректные данные');
    expect(error.details).toEqual(['Логин слишком короткий']);
  });

  it('понимает формат NestJS с массивом сообщений в message', () => {
    const error = createApiError(400, { statusCode: 400, message: ['name must be a string'], error: 'Bad Request' });

    expect(error.message).toBe('Проверьте правильность заполнения полей.');
    expect(error.details).toEqual(['name must be a string']);
  });

  it('подставляет понятный текст по статусу, если тела нет или оно не JSON', () => {
    expect(createApiError(404, undefined).message).toBe('Ничего не найдено.');
    expect(createApiError(502, '<html>Bad gateway</html>').message).toBe(
      'Сервис временно недоступен. Попробуйте позже.',
    );
    expect(createApiError(418, '').message).toBe(DEFAULT_API_ERROR_MESSAGE);
    expect(createApiError(409, { statusCode: 409, message: '   ', error: 'Conflict' }).message).toBe(
      'Такие данные уже используются.',
    );
  });
});

describe('getApiErrorMessage', () => {
  it('возвращает сообщение ApiError', () => {
    expect(getApiErrorMessage(createApiError(409, errorResponse(409, 'Логин уже занят')))).toBe('Логин уже занят');
  });

  it('понимает «сырой» ErrorResponseDto', () => {
    expect(getApiErrorMessage(errorResponse(403, 'Доступ запрещён'))).toBe('Доступ запрещён');
  });

  it('сообщает о проблеме с сетью для TypeError от fetch', () => {
    expect(getApiErrorMessage(new TypeError('Failed to fetch'))).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('возвращает fallback для неизвестных ошибок', () => {
    expect(getApiErrorMessage(new Error('boom'), 'Запасной текст')).toBe('Запасной текст');
    expect(getApiErrorMessage(null)).toBe(DEFAULT_API_ERROR_MESSAGE);
    expect(getApiErrorMessage(errorResponse(500, ''), 'Запасной текст')).toBe('Запасной текст');
  });
});

describe('getApiErrorDetails', () => {
  it('убирает пустые строки и дубликаты', () => {
    const error = createApiError(400, errorResponse(400, 'Ошибка', ['Поле A', '', 'Поле A', 'Поле B']));
    expect(getApiErrorDetails(error)).toEqual(['Поле A', 'Поле B']);
  });

  it('возвращает пустой список, если details нет', () => {
    expect(getApiErrorDetails(createApiError(401, errorResponse(401, 'Нужен вход')))).toEqual([]);
    expect(getApiErrorDetails(new Error('x'))).toEqual([]);
  });

  it('читает details из «сырого» ErrorResponseDto', () => {
    expect(getApiErrorDetails(errorResponse(400, 'Ошибка', ['Поле A']))).toEqual(['Поле A']);
  });
});

describe('getApiErrorStatus и isErrorResponse', () => {
  it('определяет статус из ApiError и ErrorResponseDto', () => {
    expect(getApiErrorStatus(createApiError(409, undefined))).toBe(409);
    expect(getApiErrorStatus(errorResponse(404, 'Не найдено'))).toBe(404);
    expect(getApiErrorStatus(new TypeError('Failed to fetch'))).toBeUndefined();
  });

  it('не принимает объекты без message/statusCode', () => {
    expect(isErrorResponse({ message: 'x' })).toBe(false);
    expect(isErrorResponse({ statusCode: 400 })).toBe(false);
    expect(isErrorResponse('x')).toBe(false);
  });
});

describe('shouldRetryRequest', () => {
  it('не повторяет ошибки клиента 4xx', () => {
    expect(shouldRetryRequest(0, createApiError(404, undefined))).toBe(false);
    expect(shouldRetryRequest(0, createApiError(401, undefined))).toBe(false);
  });

  it('повторяет сетевые ошибки и 5xx не больше двух раз', () => {
    expect(shouldRetryRequest(0, createApiError(503, undefined))).toBe(true);
    expect(shouldRetryRequest(1, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetryRequest(2, createApiError(500, undefined))).toBe(false);
  });
});

describe('handleTanstackApiResponse', () => {
  it('возвращает данные успешного ответа', () => {
    const response = new Response(null, { status: 200 });
    expect(handleTanstackApiResponse({ data: { id: 1 }, response })).toEqual({ id: 1 });
  });

  it('бросает ApiError со статусом и сообщением при ошибке, даже с пустым телом', () => {
    const conflict = new Response(null, { status: 409 });
    expect(() =>
      handleTanstackApiResponse({ error: errorResponse(409, 'Логин уже занят'), response: conflict }),
    ).toThrow('Логин уже занят');

    const unauthorized = new Response(null, { status: 401 });
    try {
      handleTanstackApiResponse({ error: undefined, response: unauthorized });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(401);
    }
  });

  it('для 204 возвращает undefined', () => {
    expect(handleTanstackApiResponse<void>({ data: undefined, response: new Response(null, { status: 204 }) })).toBe(
      undefined,
    );
  });
});

describe('handleInternalApiResponse', () => {
  it('разделяет успешный и ошибочный ответ по HTTP-статусу', () => {
    expect(
      handleInternalApiResponse<{ a: number }, unknown>({ data: { a: 1 }, response: new Response() }),
    ).toMatchObject({
      data: { a: 1 },
      error: undefined,
    });

    const failed = handleInternalApiResponse<{ a: number }, unknown>({
      error: undefined,
      response: new Response(null, { status: 401 }),
    });
    expect(failed.data).toBeUndefined();
    expect(failed.response.ok).toBe(false);
  });
});
