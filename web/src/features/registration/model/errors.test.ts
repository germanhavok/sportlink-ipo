import { createApiError } from '@/shared/api/errors';
import { describe, expect, it } from 'vitest';
import { getRegistrationErrorFeedback, LOGIN_TAKEN_MESSAGE, REGISTRATION_FAILED_MESSAGE } from './errors';

describe('getRegistrationErrorFeedback', () => {
  it('409 — «Логин уже занят» у поля логина', () => {
    const feedback = getRegistrationErrorFeedback(
      createApiError(409, { statusCode: 409, error: 'Conflict', message: 'Пользователь существует' }),
    );

    expect(feedback).toEqual({ loginError: LOGIN_TAKEN_MESSAGE });
    expect(LOGIN_TAKEN_MESSAGE.startsWith('Логин уже занят')).toBe(true);
  });

  it('400 — общее сообщение бэкенда и details', () => {
    const feedback = getRegistrationErrorFeedback(
      createApiError(400, {
        statusCode: 400,
        error: 'Bad Request',
        message: 'Неизвестный вид спорта',
        details: ['sportIds: вид спорта 999 не найден'],
      }),
    );

    expect(feedback).toEqual({
      formError: { message: 'Неизвестный вид спорта', details: ['sportIds: вид спорта 999 не найден'] },
    });
  });

  it('неизвестная ошибка — запасной текст', () => {
    expect(getRegistrationErrorFeedback(new Error('boom'))).toEqual({
      formError: { message: REGISTRATION_FAILED_MESSAGE, details: [] },
    });
  });
});
