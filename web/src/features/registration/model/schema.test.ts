import { describe, expect, it } from 'vitest';
import {
  IOrganizationRegistrationFormValues,
  IUserRegistrationFormValues,
  organizationRegistrationFormInitialValues,
  organizationRegistrationFormSchema,
  PASSWORDS_MISMATCH_MESSAGE,
  userRegistrationFormSchema,
} from './schema';

const validUser: IUserRegistrationFormValues = {
  login: 'anna.petrova',
  name: 'Анна',
  password: 'secret-pass',
  passwordConfirm: 'secret-pass',
};

const validOrganization: IOrganizationRegistrationFormValues = {
  ...organizationRegistrationFormInitialValues,
  login: 'ladya.club',
  password: 'secret-pass',
  passwordConfirm: 'secret-pass',
  representativeName: 'Иван Петров',
  organizationName: 'Клуб «Ладья»',
  description: 'Шахматы для детей и взрослых',
  sportIds: [1],
};

const pathsWithErrors = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.success ? [] : Array.from(new Set((result.error?.issues ?? []).map((issue) => issue.path.join('.'))));

describe('userRegistrationFormSchema', () => {
  it('принимает корректные данные', () => {
    expect(userRegistrationFormSchema.safeParse(validUser).success).toBe(true);
  });

  it('показывает несовпадение паролей у поля повтора', () => {
    const result = userRegistrationFormSchema.safeParse({ ...validUser, passwordConfirm: 'other-pass' });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ['passwordConfirm'], message: PASSWORDS_MISMATCH_MESSAGE }),
    ]);
  });

  it('проверяет несовпадение паролей одновременно с ошибками других полей', () => {
    const result = userRegistrationFormSchema.safeParse({ ...validUser, login: 'a', passwordConfirm: 'other-pass' });

    expect(pathsWithErrors(result)).toEqual(['login', 'passwordConfirm']);
  });

  it('требует повтор пароля', () => {
    const result = userRegistrationFormSchema.safeParse({ ...validUser, passwordConfirm: '' });

    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['Повторите пароль']);
  });

  it('проверяет граничные значения логина, имени и пароля по контракту', () => {
    expect(pathsWithErrors(userRegistrationFormSchema.safeParse({ ...validUser, login: 'abc' }))).toEqual([]);
    expect(pathsWithErrors(userRegistrationFormSchema.safeParse({ ...validUser, login: 'ab' }))).toEqual(['login']);
    expect(pathsWithErrors(userRegistrationFormSchema.safeParse({ ...validUser, name: ' ' }))).toEqual(['name']);
    expect(
      pathsWithErrors(
        userRegistrationFormSchema.safeParse({ ...validUser, password: '1234567', passwordConfirm: '1234567' }),
      ),
    ).toEqual(['password']);
  });
});

describe('organizationRegistrationFormSchema', () => {
  it('принимает корректные данные', () => {
    expect(organizationRegistrationFormSchema.safeParse(validOrganization).success).toBe(true);
  });

  it('проверяет и пароли, и количество видов спорта', () => {
    const result = organizationRegistrationFormSchema.safeParse({
      ...validOrganization,
      passwordConfirm: 'x',
      sportIds: [],
    });

    expect(pathsWithErrors(result)).toEqual(['passwordConfirm', 'sportIds']);
  });

  it('требует имя представителя и профиль организации', () => {
    const result = organizationRegistrationFormSchema.safeParse({
      ...validOrganization,
      representativeName: '',
      organizationName: '',
      description: 'коротко',
    });

    expect(pathsWithErrors(result)).toEqual(['representativeName', 'organizationName', 'description']);
  });
});
