import { describe, expect, it } from 'vitest';
import { toRegisterOrganizationRequest, toRegisterUserRequest } from './mappers';
import { organizationRegistrationFormInitialValues } from './schema';

describe('toRegisterUserRequest', () => {
  it('обрезает логин и имя, пароль передаёт без изменений', () => {
    expect(
      toRegisterUserRequest({
        login: ' anna ',
        name: ' Анна ',
        password: ' pass word ',
        passwordConfirm: ' pass word ',
      }),
    ).toStrictEqual({ login: 'anna', name: 'Анна', password: ' pass word ' });
  });
});

describe('toRegisterOrganizationRequest', () => {
  it('собирает RegisterOrganizationDto: имя представителя → name, профиль → organization', () => {
    const request = toRegisterOrganizationRequest({
      ...organizationRegistrationFormInitialValues,
      login: ' ladya ',
      password: 'secret-pass',
      passwordConfirm: 'secret-pass',
      representativeName: ' Иван Петров ',
      organizationName: 'Клуб «Ладья»',
      description: 'Шахматы для детей и взрослых',
      sportIds: [5],
      newSportNames: ['Падел'],
      website: 'ladya.ru',
    });

    expect(request).toStrictEqual({
      login: 'ladya',
      password: 'secret-pass',
      name: 'Иван Петров',
      organization: {
        name: 'Клуб «Ладья»',
        description: 'Шахматы для детей и взрослых',
        sportIds: [5],
        newSportNames: ['Падел'],
        website: 'https://ladya.ru',
      },
    });
  });

  it('не передаёт поле повтора пароля', () => {
    const request = toRegisterOrganizationRequest({
      ...organizationRegistrationFormInitialValues,
      login: 'ladya',
      password: 'p',
      passwordConfirm: 'p',
      representativeName: 'Иван',
      organizationName: 'Клуб',
      description: 'Описание клуба',
      sportIds: [1],
    });

    expect(request).not.toHaveProperty('passwordConfirm');
    expect(request.organization).not.toHaveProperty('city');
  });
});
