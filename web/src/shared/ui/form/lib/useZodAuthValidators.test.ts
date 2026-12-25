import { describe, expect, it } from 'vitest';
import {
  loginValidator,
  newLoginValidator,
  newPasswordValidator,
  passwordValidator,
  personNameValidator,
} from './useZodAuthValidators';

const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe('newLoginValidator (регистрация: 3..64, ^[a-zA-Z0-9._-]+$)', () => {
  it('принимает граничные длины 3 и 64', () => {
    expect(newLoginValidator.safeParse('abc').success).toBe(true);
    expect(newLoginValidator.safeParse('a'.repeat(64)).success).toBe(true);
  });

  it('отклоняет 2 и 65 символов', () => {
    expect(firstMessage(newLoginValidator.safeParse('ab'))).toBe('Логин должен быть не короче 3 символов');
    expect(firstMessage(newLoginValidator.safeParse('a'.repeat(65)))).toBe('Логин не может быть длиннее 64 символов');
  });

  it('разрешает точку, дефис и подчёркивание, запрещает кириллицу и пробелы внутри', () => {
    expect(newLoginValidator.safeParse('ivan.petrov_2-x').success).toBe(true);
    expect(newLoginValidator.safeParse('иван').success).toBe(false);
    expect(newLoginValidator.safeParse('ivan petrov').success).toBe(false);
    expect(newLoginValidator.safeParse('ivan@mail').success).toBe(false);
  });

  it('обрезает пробелы по краям', () => {
    expect(newLoginValidator.parse('  ivan  ')).toBe('ivan');
  });

  it('пустое значение — просьба придумать логин', () => {
    expect(firstMessage(newLoginValidator.safeParse(''))).toBe('Придумайте логин');
  });
});

describe('newPasswordValidator (8..128)', () => {
  it('принимает 8 и 128 символов без требований к составу', () => {
    expect(newPasswordValidator.safeParse('12345678').success).toBe(true);
    expect(newPasswordValidator.safeParse('x'.repeat(128)).success).toBe(true);
  });

  it('отклоняет 7 и 129 символов', () => {
    expect(firstMessage(newPasswordValidator.safeParse('1234567'))).toBe('Пароль должен быть не короче 8 символов');
    expect(firstMessage(newPasswordValidator.safeParse('x'.repeat(129)))).toBe(
      'Пароль не может быть длиннее 128 символов',
    );
  });
});

describe('personNameValidator (1..100 после trim)', () => {
  it('принимает 1 и 100 символов', () => {
    expect(personNameValidator.safeParse('Я').success).toBe(true);
    expect(personNameValidator.safeParse('Я'.repeat(100)).success).toBe(true);
  });

  it('отклоняет пустое имя из пробелов и 101 символ', () => {
    expect(firstMessage(personNameValidator.safeParse('   '))).toBe('Укажите имя');
    expect(personNameValidator.safeParse('Я'.repeat(101)).success).toBe(false);
  });

  it('учитывает длину после trim', () => {
    expect(personNameValidator.safeParse(`  ${'Я'.repeat(100)}  `).success).toBe(true);
  });
});

describe('валидаторы входа (LoginDto: 1..64 и 1..128)', () => {
  it('не проверяют формат логина и состав пароля', () => {
    expect(loginValidator.safeParse('ab').success).toBe(true);
    expect(passwordValidator.safeParse('1').success).toBe(true);
  });

  it('требуют заполнения и ограничивают длину', () => {
    expect(firstMessage(loginValidator.safeParse(' '))).toBe('Введите логин');
    expect(firstMessage(passwordValidator.safeParse(''))).toBe('Введите пароль');
    expect(loginValidator.safeParse('a'.repeat(65)).success).toBe(false);
    expect(passwordValidator.safeParse('a'.repeat(129)).success).toBe(false);
  });
});
