import { getApiErrorDetails, getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';

export const LOGIN_TAKEN_MESSAGE = 'Логин уже занят. Придумайте другой логин.';
export const REGISTRATION_FAILED_MESSAGE = 'Не удалось зарегистрироваться. Попробуйте ещё раз.';

export interface IRegistrationErrorFeedback {
  /** Ошибка, которую нужно показать у поля логина. */
  loginError?: string;
  /** Ошибка формы целиком: сообщение бэкенда и уточнения по полям. */
  formError?: {
    message: string;
    details: string[];
  };
}

/** Как показать ошибку регистрации: 409 — у поля логина, остальное — общим сообщением над кнопкой. */
export const getRegistrationErrorFeedback = (error: unknown): IRegistrationErrorFeedback => {
  if (getApiErrorStatus(error) === 409) {
    return { loginError: LOGIN_TAKEN_MESSAGE };
  }

  return {
    formError: {
      message: getApiErrorMessage(error, REGISTRATION_FAILED_MESSAGE),
      details: getApiErrorDetails(error),
    },
  };
};
