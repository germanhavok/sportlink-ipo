import { MOSCOW_TIME_ZONE } from '@/shared/lib/event-time';
import { describe, expect, it } from 'vitest';
import { buildSearchGroups, countSearchResults, getSearchStatus, type ISearchSources } from './searchResults';

const settled = <T>(data: T[]) => ({ data, isPending: false, isError: false });
const failed = { data: undefined, isPending: false, isError: true };
const pending = { data: undefined, isPending: true, isError: false };

const sources = (overrides: Partial<ISearchSources> = {}): ISearchSources => ({
  events: settled([
    {
      id: 1,
      title: 'Йога в парке',
      startsAt: '2026-10-21T07:00:00Z',
      locationType: 'offline',
      location: 'Парк Горького',
    },
    { id: 2, title: 'Йога онлайн', startsAt: '2026-10-21T07:00:00Z', locationType: 'online', location: '' },
  ]),
  organizations: settled([]),
  sports: settled([{ id: 5, name: 'Йога' }]),
  ...overrides,
});

describe('buildSearchGroups', () => {
  it('показывает только группы с настоящими находками и ссылку на все совпадения', () => {
    const groups = buildSearchGroups({ search: 'йога', sources: sources(), timeZone: 'Asia/Krasnoyarsk' });

    expect(groups.map((group) => group.id)).toEqual(['events', 'sports']);
    expect(groups[0].items.map((item) => item.href)).toEqual([
      '/events/1',
      '/events/2',
      '/events?search=%D0%B9%D0%BE%D0%B3%D0%B0&view=list&range=all',
    ]);
    expect(groups[0].items[2]).toMatchObject({ isAction: true });
    expect(countSearchResults(groups)).toBe(3);
  });

  it('офлайн и онлайн показывает только в поясе браузера', () => {
    const [events] = buildSearchGroups({ search: 'йога', sources: sources(), timeZone: 'Asia/Krasnoyarsk' });

    expect(events.items[0].description).toContain('14:00');
    expect(events.items[0].description).not.toMatch(/по Москве|у вас/);
    expect(events.items[0].description).toContain('Парк Горького');
    expect(events.items[1].description).toContain('14:00');
    expect(events.items[1].description).not.toContain('по Москве');
    expect(events.items[1].description).toContain('Онлайн');
  });

  it('без находок оставляет только переход в каталог, а пока источники грузятся — ничего', () => {
    const empty = sources({ events: settled([]), sports: settled([]) });
    expect(buildSearchGroups({ search: 'кёрлинг', sources: empty, timeZone: MOSCOW_TIME_ZONE })).toEqual([
      expect.objectContaining({
        id: 'catalog',
        items: [expect.objectContaining({ isAction: true }), expect.anything()],
      }),
    ]);
    expect(
      buildSearchGroups({
        search: 'кёрлинг',
        sources: { ...empty, organizations: pending },
        timeZone: MOSCOW_TIME_ZONE,
      }),
    ).toEqual([]);
  });

  it('не выдумывает находки, когда все источники ответили ошибкой', () => {
    const allFailed = { events: failed, organizations: failed, sports: failed };
    expect(buildSearchGroups({ search: 'йога', sources: allFailed, timeZone: MOSCOW_TIME_ZONE })).toEqual([]);
  });
});

describe('getSearchStatus', () => {
  const base = { search: 'йога', isSearchable: true, isDebouncing: false, resultCount: 0 };

  it('подсказывает минимум символов до начала поиска', () => {
    expect(getSearchStatus({ ...base, isSearchable: false, sources: sources() })).toMatchObject({ tone: 'hint' });
  });

  it('сообщает о загрузке, итогах и пустом результате', () => {
    expect(getSearchStatus({ ...base, isDebouncing: true, sources: sources() })).toMatchObject({
      tone: 'loading',
      text: 'Ищем…',
    });
    expect(getSearchStatus({ ...base, resultCount: 3, sources: sources() })).toEqual({
      tone: 'results',
      text: 'Найдено: 3.',
      canRetry: false,
    });
    expect(getSearchStatus({ ...base, sources: sources() })).toMatchObject({
      tone: 'empty',
      text: expect.stringContaining('По запросу «йога» ничего не нашли'),
    });
  });

  it('называет недоступные источники и предлагает повторить', () => {
    expect(getSearchStatus({ ...base, resultCount: 2, sources: sources({ organizations: failed }) })).toEqual({
      tone: 'results',
      text: 'Найдено: 2. Не загрузились: организации.',
      canRetry: true,
    });
    expect(
      getSearchStatus({ ...base, sources: { events: failed, organizations: failed, sports: failed } }),
    ).toMatchObject({ tone: 'error', canRetry: true });
  });
});
