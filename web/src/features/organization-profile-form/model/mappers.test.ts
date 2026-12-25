import type { IOrganization } from '@/shared/api/organizations/model/types';
import { describe, expect, it } from 'vitest';
import { organizationToProfileFormValues, toOrganizationProfileInput, toUpdateOrganizationRequest } from './mappers';
import { IOrganizationProfileFormValues, organizationProfileFormInitialValues } from './schema';

/** Шаблон вида спорта без настроек — для фикстур, где шаблон не важен. */
const EMPTY_SPORT_TEMPLATE = {
  registrationMode: null,
  minParticipants: null,
  maxParticipants: null,
  teamCount: null,
  teamSize: null,
  levelMin: null,
  levelMax: null,
  minAge: null,
  maxAge: null,
  durationMinutes: null,
  conditions: null,
  equipment: [],
  roles: [],
  beginnerFriendly: null,
  allowLateJoin: null,
  locationType: null,
  lockedFields: [],
};

const baseValues: IOrganizationProfileFormValues = {
  ...organizationProfileFormInitialValues,
  organizationName: '  Клуб «Ладья»  ',
  description: '  Шахматы для детей и взрослых  ',
  sportIds: [3, 1, 3],
  newSportNames: [],
};

describe('toOrganizationProfileInput (регистрация)', () => {
  it('обрезает пробелы, убирает дубликаты id и не отправляет пустые необязательные поля', () => {
    expect(toOrganizationProfileInput(baseValues)).toStrictEqual({
      name: 'Клуб «Ладья»',
      description: 'Шахматы для детей и взрослых',
      sportIds: [3, 1],
    });
  });

  it('не отправляет пустой sportIds, если выбраны только свои варианты', () => {
    const result = toOrganizationProfileInput({ ...baseValues, sportIds: [], newSportNames: ['  Падел  '] });

    expect(result).not.toHaveProperty('sportIds');
    expect(result.newSportNames).toEqual(['Падел']);
  });

  it('убирает дубликаты своих вариантов без учёта регистра, пробелов и ё/е', () => {
    const result = toOrganizationProfileInput({
      ...baseValues,
      newSportNames: ['Падел', 'падел', 'Танцы  на  льду', 'танцы на льду', 'Ёрш', 'ерш'],
    });

    expect(result.newSportNames).toEqual(['Падел', 'Танцы на льду', 'Ёрш']);
  });

  it('передаёт заполненные контакты и нормализует сайт', () => {
    const result = toOrganizationProfileInput({
      ...baseValues,
      city: ' Казань ',
      contactEmail: ' club@mail.ru ',
      contactPhone: ' +7 900 123-45-67 ',
      website: ' example.ru ',
    });

    expect(result).toMatchObject({
      city: 'Казань',
      contactEmail: 'club@mail.ru',
      contactPhone: '+7 900 123-45-67',
      website: 'https://example.ru',
    });
  });
});

describe('toUpdateOrganizationRequest (кабинет)', () => {
  it('отправляет очищенные необязательные поля как null, а sportIds — всегда', () => {
    expect(toUpdateOrganizationRequest({ ...baseValues, sportIds: [], newSportNames: ['Падел'] })).toStrictEqual({
      name: 'Клуб «Ладья»',
      description: 'Шахматы для детей и взрослых',
      sportIds: [],
      newSportNames: ['Падел'],
      city: null,
      contactEmail: null,
      contactPhone: null,
      website: null,
    });
  });

  it('не отправляет пустой newSportNames', () => {
    const result = toUpdateOrganizationRequest(baseValues);

    expect(result).not.toHaveProperty('newSportNames');
    expect(result.sportIds).toEqual([3, 1]);
  });

  it('передаёт заполненные контакты', () => {
    const result = toUpdateOrganizationRequest({
      ...baseValues,
      city: 'Москва',
      contactEmail: 'a@b.ru',
      contactPhone: '89001234567',
      website: 'http://club.ru',
    });

    expect(result).toMatchObject({
      city: 'Москва',
      contactEmail: 'a@b.ru',
      contactPhone: '89001234567',
      website: 'http://club.ru',
    });
  });
});

describe('organizationToProfileFormValues', () => {
  it('превращает профиль в значения формы: null → пустая строка, виды спорта → id', () => {
    const organization: IOrganization = {
      id: 7,
      name: 'Клуб',
      description: 'Описание клуба',
      sports: [
        {
          id: 1,
          name: 'Шахматы',
          isSystem: true,
          isAdminDefined: true,
          isPopular: false,
          defaultFormat: 'open_group',
          version: 1,
          template: EMPTY_SPORT_TEMPLATE,
        },
        {
          id: 42,
          name: 'Падел',
          isSystem: false,
          isAdminDefined: false,
          isPopular: false,
          defaultFormat: 'open_group',
          version: 1,
          template: EMPTY_SPORT_TEMPLATE,
        },
      ],
      city: null,
      contactEmail: 'a@b.ru',
      contactPhone: null,
      website: null,
      status: 'rejected',
      rejectionReason: 'Нет контактов',
      reviewedAt: '2026-10-01T10:00:00.000Z',
      createdAt: '2026-09-01T10:00:00.000Z',
      updatedAt: '2026-10-01T10:00:00.000Z',
    };

    expect(organizationToProfileFormValues(organization)).toStrictEqual({
      organizationName: 'Клуб',
      description: 'Описание клуба',
      sportIds: [1, 42],
      newSportNames: [],
      city: '',
      contactEmail: 'a@b.ru',
      contactPhone: '',
      website: '',
    });
  });
});
