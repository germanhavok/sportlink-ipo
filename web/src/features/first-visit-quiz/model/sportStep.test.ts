import { describe, expect, it } from 'vitest';
import { getSportStepView, OTHER_SPORTS_PAGE_SIZE, type IQuizSport } from './sportStep';

const sport = (id: number, name: string, isPopular = false): IQuizSport => ({ id, name, isPopular });

const catalog: IQuizSport[] = [
  sport(1, 'Футбол', true),
  sport(2, 'Бег', true),
  sport(3, 'Шахматы'),
  sport(4, 'Настольный теннис'),
  sport(5, 'Теннис'),
  sport(6, 'Ёга-стретчинг'),
  sport(7, 'Акробатика'),
];

const closed = { query: '', selectedIds: [], isListOpen: false, visibleCount: OTHER_SPORTS_PAGE_SIZE };

describe('Шаг «Что вам интересно?»', () => {
  it('карточки — только популярные виды из каталога, список до «Показать все» закрыт', () => {
    const view = getSportStepView(catalog, closed);

    expect(view.popular.map((item) => item.id)).toEqual([1, 2]);
    expect(view.isListShown).toBe(false);
    expect(view.list).toEqual([]);
    expect(view.othersCount).toBe(5);
  });

  it('«Показать все» — остальные виды по алфавиту', () => {
    const view = getSportStepView(catalog, { ...closed, isListOpen: true });

    expect(view.list.map((item) => item.name)).toEqual([
      'Акробатика',
      'Ёга-стретчинг',
      'Настольный теннис',
      'Теннис',
      'Шахматы',
    ]);
  });

  it('ищет по всему каталогу: сначала начало названия, регистр и «ё» не мешают', () => {
    expect(getSportStepView(catalog, { ...closed, query: '  ТЕННИС ' }).list.map((item) => item.id)).toEqual([5, 4]);
    expect(getSportStepView(catalog, { ...closed, query: 'бег' }).list.map((item) => item.id)).toEqual([2]);
    expect(getSportStepView(catalog, { ...closed, query: 'йога' }).listTotal).toBe(0);
    expect(getSportStepView(catalog, { ...closed, query: 'ега' }).list.map((item) => item.id)).toEqual([6]);
  });

  it('показывает список порциями, но ищет по всему массиву', () => {
    const big = Array.from({ length: 30 }, (_, index) => sport(index + 1, `Вид ${String(index + 1).padStart(2, '0')}`));

    const first = getSportStepView(big, { ...closed, query: 'вид' });
    expect(first.list).toHaveLength(OTHER_SPORTS_PAGE_SIZE);
    expect(first.listTotal).toBe(30);
    expect(getSportStepView(big, { ...closed, query: 'вид 30' }).list.map((item) => item.id)).toEqual([30]);
    expect(getSportStepView(big, { ...closed, query: 'вид', visibleCount: 24 }).list).toHaveLength(24);
  });

  it('без популярных видов список открыт сразу', () => {
    const view = getSportStepView([sport(3, 'Шахматы'), sport(7, 'Акробатика')], closed);

    expect(view.isListShown).toBe(true);
    expect(view.list.map((item) => item.id)).toEqual([7, 3]);
  });

  it('выбранные видны в порядке выбора, даже если не попали в список', () => {
    const view = getSportStepView(catalog, { ...closed, query: 'футбол', selectedIds: [5, 1, 999] });

    expect(view.selected.map((item) => item.id)).toEqual([5, 1]);
  });
});
