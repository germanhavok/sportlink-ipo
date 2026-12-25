import type { IPublicOrganization } from '@/shared/api/organizations/model/types';
import type { IFeaturedPerson } from '@/shared/api/publicProfiles/types';
import { describe, expect, it } from 'vitest';
import {
  getMonogram,
  HOME_STORIES_LIMIT,
  pickIntroducedOrganization,
  resolveOrganizationPanel,
  selectSuccessStories,
} from './introductions';

const organization = (id: number, filled: { description?: string; city?: string | null; sports?: number } = {}) =>
  ({
    id,
    name: `Клуб ${id}`,
    description: filled.description ?? '',
    city: filled.city ?? null,
    sports: Array.from({ length: filled.sports ?? 0 }, (_, index) => ({ id: index + 1, name: 'Йога' })),
  }) as IPublicOrganization;

const person = (userId: number, quote = '') => ({ userId, name: `Участник ${userId}`, quote }) as IFeaturedPerson;

const base = { isPending: false, isError: false, sample: 0 };

describe('панель организации на главной', () => {
  it('показывает настоящую организацию и гостю, и вошедшему', () => {
    const items = [organization(1)];

    expect(resolveOrganizationPanel({ ...base, organizations: items, isGuest: true })).toEqual({
      kind: 'organization',
      organization: items[0],
    });
    expect(resolveOrganizationPanel({ ...base, organizations: items, isGuest: false }).kind).toBe('organization');
  });

  it('без организаций зовёт гостя добавить свою, а вошедшему не показывает выдуманную', () => {
    expect(resolveOrganizationPanel({ ...base, organizations: [], isGuest: true })).toEqual({ kind: 'invite' });
    expect(resolveOrganizationPanel({ ...base, organizations: [], isGuest: false })).toEqual({ kind: 'hidden' });
  });

  it('ждёт сессию и каталог и сообщает об ошибке загрузки', () => {
    expect(resolveOrganizationPanel({ ...base, organizations: undefined, isPending: true, isGuest: true }).kind).toBe(
      'loading',
    );
    expect(resolveOrganizationPanel({ ...base, organizations: [], isGuest: undefined }).kind).toBe('loading');
    expect(resolveOrganizationPanel({ ...base, organizations: undefined, isError: true, isGuest: false }).kind).toBe(
      'error',
    );
  });

  it('выбирает среди самых полно заполненных организаций', () => {
    const sparse = organization(1);
    const full = organization(2, { description: 'Бегаем по субботам', city: 'Томск', sports: 1 });
    const alsoFull = organization(3, { description: 'Йога в парке', city: 'Омск', sports: 2 });

    expect(pickIntroducedOrganization([sparse, full, alsoFull], 0)).toBe(full);
    expect(pickIntroducedOrganization([sparse, full, alsoFull], 0.99)).toBe(alsoFull);
    expect(pickIntroducedOrganization([], 0.5)).toBeNull();
  });

  it('собирает монограмму из первых букв двух слов', () => {
    expect(getMonogram('  беговой   клуб «Старт» ')).toBe('БК');
  });
});

describe('истории успеха на главной', () => {
  it('берёт только профили с отзывом и не повторяет человека из панели знакомства', () => {
    const stories = selectSuccessStories([person(1, 'Нашла команду'), person(2), person(3, 'Вернулся в спорт')]);

    expect(stories.map(({ userId }) => userId)).toEqual([3]);
  });

  it('без настоящих отзывов возвращает пустой список, и блок не показывается', () => {
    expect(selectSuccessStories(undefined)).toEqual([]);
    expect(selectSuccessStories([person(1, 'Отзыв в панели'), person(2, '   ')])).toEqual([]);
  });

  it('ограничивает число историй', () => {
    const people = [1, 2, 3, 4, 5].map((id) => person(id, `История ${id}`));

    expect(selectSuccessStories(people)).toHaveLength(HOME_STORIES_LIMIT);
  });
});
