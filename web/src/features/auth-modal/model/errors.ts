import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';

export const INVALID_CREDENTIALS_MESSAGE =
  'Неверный логин или пароль. Проверьте раскладку клавиатуры и не включён ли Caps Lock.';
export const LOGIN_FAILED_MESSAGE = 'Не удалось войти. Попробуйте ещё раз.';

/** Сообщение об ошибке входа: для 401 — понятная подсказка, иначе — сообщение бэкенда. */
export const getLoginErrorMessage = (error: unknown): string => {
  if (getApiErrorStatus(error) === 401) {
    return INVALID_CREDENTIALS_MESSAGE;
  }

  return getApiErrorMessage(error, LOGIN_FAILED_MESSAGE);
};
