import type { ISport } from '@/shared/api/sports/model/types';
import { describe, expect, it } from 'vitest';
import {
  addCustomSport,
  cleanSportName,
  getAddCustomSportMessage,
  mergeSportOptions,
  normalizeSportName,
} from './sports';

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

const sports: ISport[] = [
  {
    id: 1,
    name: 'Футбол',
    isSystem: true,
    isAdminDefined: true,
    isPopular: false,
    defaultFormat: 'open_group',
    version: 1,
    template: EMPTY_SPORT_TEMPLATE,
  },
  {
    id: 2,
    name: 'Скандинавская ходьба',
    isSystem: true,
    isAdminDefined: true,
    isPopular: false,
    defaultFormat: 'open_group',
    version: 1,
    template: EMPTY_SPORT_TEMPLATE,
  },
  {
    id: 3,
    name: 'Ёга-пилатес',
    isSystem: false,
    isAdminDefined: false,
    isPopular: false,
    defaultFormat: 'open_group',
    version: 1,
    template: EMPTY_SPORT_TEMPLATE,
  },
];

describe('нормализация названий', () => {
  it('cleanSportName схлопывает пробелы, сохраняя регистр', () => {
    expect(cleanSportName('  Настольный   теннис ')).toBe('Настольный теннис');
  });

  it('normalizeSportName — как на бэкенде: trim, пробелы, нижний регистр, ё → е', () => {
    expect(normalizeSportName('  ЁГА   Пилатес ')).toBe('ега пилатес');
  });
});

describe('addCustomSport', () => {
  it('добавляет новое название в newSportNames', () => {
    expect(addCustomSport({ name: '  Падел ', sports, sportIds: [1], newSportNames: [] })).toEqual({
      status: 'added',
      sportIds: [1],
      newSportNames: ['Падел'],
      sportName: 'Падел',
    });
  });

  it('отмечает вид спорта из справочника вместо добавления дубликата', () => {
    expect(addCustomSport({ name: 'скандинавская  ходьба', sports, sportIds: [], newSportNames: [] })).toEqual({
      status: 'selected-existing',
      sportIds: [2],
      newSportNames: [],
      sportName: 'Скандинавская ходьба',
    });
  });

  it('учитывает ё/е при поиске в справочнике', () => {
    expect(addCustomSport({ name: 'ега-пилатес', sports, sportIds: [], newSportNames: [] }).status).toBe(
      'selected-existing',
    );
  });

  it('сообщает, что вид спорта уже отмечен или уже добавлен', () => {
    expect(addCustomSport({ name: 'футбол', sports, sportIds: [1], newSportNames: [] }).status).toBe(
      'already-selected',
    );
    expect(addCustomSport({ name: 'ПАДЕЛ', sports, sportIds: [], newSportNames: ['Падел'] }).status).toBe(
      'already-added',
    );
  });

  it('не добавляет шестой свой вариант', () => {
    const result = addCustomSport({
      name: 'Керлинг',
      sports,
      sportIds: [],
      newSportNames: ['аа', 'бб', 'вв', 'гг', 'дд'],
    });

    expect(result.status).toBe('limit-reached');
    expect(result.newSportNames).toHaveLength(5);
  });
});

describe('getAddCustomSportMessage', () => {
  it('формирует понятные сообщения', () => {
    expect(getAddCustomSportMessage({ status: 'added', sportName: 'Падел' })).toBe('«Падел» добавлен в список.');
    expect(getAddCustomSportMessage({ status: 'selected-existing', sportName: 'Футбол' })).toBe(
      '«Футбол» уже есть в списке — мы его отметили.',
    );
    expect(getAddCustomSportMessage({ status: 'limit-reached', sportName: 'x' })).toBe(
      'Можно добавить не больше 5 своих видов спорта.',
    );
  });
});

describe('mergeSportOptions', () => {
  it('добавляет виды спорта организации, которых нет в справочнике, без дубликатов', () => {
    const extra: ISport[] = [
      {
        id: 1,
        name: 'Футбол',
        isSystem: true,
        isAdminDefined: true,
        isPopular: false,
        defaultFormat: 'open_group',
        version: 1,
        template: EMPTY_SPORT_TEMPLATE,
      },
      {
        id: 99,
        name: 'Падел',
        isSystem: false,
        isAdminDefined: false,
        isPopular: false,
        defaultFormat: 'open_group',
        version: 1,
        template: EMPTY_SPORT_TEMPLATE,
      },
    ];

    expect(mergeSportOptions(sports, extra).map((sport) => sport.id)).toEqual([1, 2, 3, 99]);
  });
});
