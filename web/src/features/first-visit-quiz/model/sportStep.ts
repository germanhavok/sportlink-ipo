import type { ISport } from '@/shared/api/sports/model/types';

/** Вид спорта в квизе: достаточно названия и признака «популярный» из каталога. */
export type IQuizSport = Pick<ISport, 'id' | 'name' | 'isPopular'>;

/** Сколько видов показываем в списке «Другие виды спорта» за один раз — без стены из всего каталога. */
export const OTHER_SPORTS_PAGE_SIZE = 12;

export interface ISportStepOptions {
  /** Текст поиска; ищем по всему каталогу, включая популярные виды. */
  query: string;
  selectedIds: readonly number[];
  /** Открыт ли алфавитный список «Показать все». */
  isListOpen: boolean;
  /** Сколько строк списка уже показано. */
  visibleCount: number;
}

export interface ISportStepView {
  /** Карточки популярных видов в порядке каталога. */
  popular: IQuizSport[];
  isSearching: boolean;
  /** Показан ли список под поиском: совпадения или все остальные виды по алфавиту. */
  isListShown: boolean;
  /** Видимая часть списка. */
  list: IQuizSport[];
  /** Сколько всего видов в списке, включая скрытые за «Показать ещё». */
  listTotal: number;
  /** Сколько непопулярных видов откроет «Показать все». */
  othersCount: number;
  /** Выбранные виды в порядке выбора — их видно и можно убрать, даже если они не попали в список. */
  selected: IQuizSport[];
}

/** Ключ сравнения названий: регистр, лишние пробелы и «ё» не мешают поиску. */
export const normalizeSportName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru').replace(/ё/g, 'е');

const byName = (left: IQuizSport, right: IQuizSport) => left.name.localeCompare(right.name, 'ru');

/**
 * Собирает шаг «Что вам интересно?»: карточки популярных видов (`isPopular`) и список «Другие виды спорта».
 * Поиск идёт по всему каталогу — сначала названия, которые начинаются с запроса, затем остальные совпадения,
 * внутри групп по алфавиту. Без поиска список открывается кнопкой «Показать все» и содержит непопулярные виды;
 * если популярных нет, список открыт сразу. Ограничение видимых строк не сужает сам поиск.
 */
export const getSportStepView = (sports: readonly IQuizSport[], options: ISportStepOptions): ISportStepView => {
  const popular = sports.filter((sport) => sport.isPopular);
  const others = sports.filter((sport) => !sport.isPopular);
  const query = normalizeSportName(options.query);
  const isSearching = query !== '';
  let pool: IQuizSport[] = [];

  if (isSearching) {
    const matches = sports.filter((sport) => normalizeSportName(sport.name).includes(query));
    const starts = matches.filter((sport) => normalizeSportName(sport.name).startsWith(query)).sort(byName);
    const contains = matches.filter((sport) => !normalizeSportName(sport.name).startsWith(query)).sort(byName);
    pool = [...starts, ...contains];
  } else if (options.isListOpen || popular.length === 0) {
    pool = [...others].sort(byName);
  }

  const byId = new Map(sports.map((sport) => [sport.id, sport]));

  return {
    popular,
    isSearching,
    isListShown: isSearching || options.isListOpen || popular.length === 0,
    list: pool.slice(0, Math.max(OTHER_SPORTS_PAGE_SIZE, options.visibleCount)),
    listTotal: pool.length,
    othersCount: others.length,
    selected: options.selectedIds.flatMap((id) => {
      const sport = byId.get(id);
      return sport ? [sport] : [];
    }),
  };
};
