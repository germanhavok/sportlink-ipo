import { string } from 'zod';

/** Ограничения полей аккаунта из контракта auth-service. */
export const ACCOUNT_LIMITS = {
  loginMin: 3,
  loginMax: 64,
  passwordMin: 8,
  passwordMax: 128,
  nameMax: 100,
} as const;

export const LOGIN_PATTERN = /^[a-zA-Z0-9._-]+$/;

export const LOGIN_HINT = `От ${ACCOUNT_LIMITS.loginMin} до ${ACCOUNT_LIMITS.loginMax} символов: латинские буквы, цифры, точка, дефис и подчёркивание`;
export const PASSWORD_HINT = `От ${ACCOUNT_LIMITS.passwordMin} до ${ACCOUNT_LIMITS.passwordMax} символов`;

/** Логин при входе: только обязательность и длина (`LoginDto`), формат проверит бэкенд. */
export const loginValidator = string()
  .trim()
  .min(1, { message: 'Введите логин' })
  .max(ACCOUNT_LIMITS.loginMax, { message: `Логин не может быть длиннее ${ACCOUNT_LIMITS.loginMax} символов` });

/** Пароль при входе (`LoginDto`). */
export const passwordValidator = string()
  .min(1, { message: 'Введите пароль' })
  .max(ACCOUNT_LIMITS.passwordMax, {
    message: `Пароль не может быть длиннее ${ACCOUNT_LIMITS.passwordMax} символов`,
  });

/** Логин при регистрации (`RegisterUserDto.login`). */
export const newLoginValidator = string()
  .trim()
  .min(1, { message: 'Придумайте логин' })
  .min(ACCOUNT_LIMITS.loginMin, { message: `Логин должен быть не короче ${ACCOUNT_LIMITS.loginMin} символов` })
  .max(ACCOUNT_LIMITS.loginMax, { message: `Логин не может быть длиннее ${ACCOUNT_LIMITS.loginMax} символов` })
  .regex(LOGIN_PATTERN, {
    message: 'В логине можно использовать только латинские буквы, цифры, точку, дефис и подчёркивание',
  });

/** Пароль при регистрации (`RegisterUserDto.password`). */
export const newPasswordValidator = string()
  .min(1, { message: 'Придумайте пароль' })
  .min(ACCOUNT_LIMITS.passwordMin, {
    message: `Пароль должен быть не короче ${ACCOUNT_LIMITS.passwordMin} символов`,
  })
  .max(ACCOUNT_LIMITS.passwordMax, {
    message: `Пароль не может быть длиннее ${ACCOUNT_LIMITS.passwordMax} символов`,
  });

/** Имя человека (`RegisterUserDto.name`): 1..100 символов после trim. */
export const personNameValidator = string()
  .trim()
  .min(1, { message: 'Укажите имя' })
  .max(ACCOUNT_LIMITS.nameMax, { message: `Имя не может быть длиннее ${ACCOUNT_LIMITS.nameMax} символов` });

export const useZodAuthValidators = () => {
  return {
    loginValidator,
    passwordValidator,
    newLoginValidator,
    newPasswordValidator,
    personNameValidator,
  };
};
