import { createApiError, NETWORK_ERROR_MESSAGE } from '@/shared/api/errors';
import { describe, expect, it } from 'vitest';
import { getLoginErrorMessage, INVALID_CREDENTIALS_MESSAGE, LOGIN_FAILED_MESSAGE } from './errors';

describe('getLoginErrorMessage', () => {
  it('401 — подсказка про неверный логин или пароль', () => {
    expect(
      getLoginErrorMessage(createApiError(401, { statusCode: 401, error: 'Unauthorized', message: 'Unauthorized' })),
    ).toBe(INVALID_CREDENTIALS_MESSAGE);
  });

  it('прочие ответы — сообщение бэкенда', () => {
    expect(
      getLoginErrorMessage(createApiError(400, { statusCode: 400, error: 'Bad Request', message: 'Введите логин' })),
    ).toBe('Введите логин');
  });

  it('нет сети — сообщение о подключении, иначе запасной текст', () => {
    expect(getLoginErrorMessage(new TypeError('Failed to fetch'))).toBe(NETWORK_ERROR_MESSAGE);
    expect(getLoginErrorMessage(undefined)).toBe(LOGIN_FAILED_MESSAGE);
  });
});
