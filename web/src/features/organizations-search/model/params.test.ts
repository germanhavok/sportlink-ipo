import { describe, expect, it } from 'vitest';
import { getOrganizationsListUrl, getTotalPages, parseOrganizationsListParams } from './params';

describe('parseOrganizationsListParams', () => {
  it('читает поиск и страницу', () => {
    expect(parseOrganizationsListParams({ search: '  шахматы ', page: '3' })).toEqual({ search: 'шахматы', page: 3 });
  });

  it('подставляет значения по умолчанию для некорректных параметров', () => {
    expect(parseOrganizationsListParams({})).toEqual({ search: '', page: 1 });
    expect(parseOrganizationsListParams({ page: '0' })).toEqual({ search: '', page: 1 });
    expect(parseOrganizationsListParams({ page: '-2' })).toEqual({ search: '', page: 1 });
    expect(parseOrganizationsListParams({ page: 'abc' })).toEqual({ search: '', page: 1 });
    expect(parseOrganizationsListParams({ page: '99999999999999999999' })).toEqual({ search: '', page: 1 });
  });

  it('берёт первое значение повторяющегося параметра и обрезает поиск до 100 символов', () => {
    expect(parseOrganizationsListParams({ search: ['а', 'б'], page: ['2', '5'] })).toEqual({ search: 'а', page: 2 });
    expect(parseOrganizationsListParams({ search: 'я'.repeat(150) }).search).toHaveLength(100);
  });
});

describe('getOrganizationsListUrl', () => {
  it('не добавляет параметры по умолчанию', () => {
    expect(getOrganizationsListUrl({ search: '', page: 1 })).toBe('/organizations');
    expect(getOrganizationsListUrl({ search: '   ', page: 1 })).toBe('/organizations');
  });

  it('кодирует поиск и страницу', () => {
    expect(getOrganizationsListUrl({ search: 'бег трусцой', page: 2 })).toBe(
      '/organizations?search=%D0%B1%D0%B5%D0%B3+%D1%82%D1%80%D1%83%D1%81%D1%86%D0%BE%D0%B9&page=2',
    );
  });
});

describe('getTotalPages', () => {
  it('считает страницы, минимум одна', () => {
    expect(getTotalPages(0, 20)).toBe(1);
    expect(getTotalPages(20, 20)).toBe(1);
    expect(getTotalPages(21, 20)).toBe(2);
    expect(getTotalPages(5, 0)).toBe(5);
  });
});
