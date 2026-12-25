import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPeriodQuery,
  EMPTY_CALENDAR_FILTERS,
  parseCalendarSearchParams,
  serializeCalendarSearchParams,
} from './filters';

afterEach(() => vi.unstubAllEnvs());

describe('фильтры календаря в URL', () => {
  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('запрашивает весь последний местный день сетки в %s', (timeZone) => {
    vi.stubEnv('TZ', timeZone);
    const query = buildPeriodQuery(
      new Date(2026, 9, 1),
      'announce',
      EMPTY_CALENDAR_FILTERS,
      new Date('2026-09-01T00:00:00Z'),
    );
    expect(query?.to).toBe(timeZone === 'Europe/Moscow' ? '2026-11-08T21:00:00.000Z' : '2026-11-08T17:00:00.000Z');
    expect(query?.from).toBe(timeZone === 'Europe/Moscow' ? '2026-09-27T21:00:00.000Z' : '2026-09-27T17:00:00.000Z');
  });
  it.each(['day', 'week'] as const)('сохраняет дату и вид %s при переходе по ссылке', (view) => {
    const state = parseCalendarSearchParams(new URLSearchParams({ view, date: '2026-10-20' }));
    expect(state.date).toBe('2026-10-20');
    expect(parseCalendarSearchParams(serializeCalendarSearchParams(state))).toEqual(state);
    expect(state.view).toBe(view);
    expect(parseCalendarSearchParams(new URLSearchParams({ date: '2026-02-30' })).date).toBeUndefined();
  });

  it('запрашивает полную неделю через границу месяцев, а день ограничивает полуночью', () => {
    vi.stubEnv('TZ', 'Europe/Moscow');
    const date = new Date(2026, 9, 31);
    const now = new Date(2026, 8, 1);
    expect(buildPeriodQuery(date, 'announce', EMPTY_CALENDAR_FILTERS, now, undefined, 'week')).toMatchObject({
      from: new Date(2026, 9, 26).toISOString(),
      to: new Date(2026, 10, 2).toISOString(),
    });
    expect(buildPeriodQuery(date, 'announce', EMPTY_CALENDAR_FILTERS, now, undefined, 'day')).toMatchObject({
      from: date.toISOString(),
      to: new Date(2026, 10, 1).toISOString(),
    });
  });

  it('сохраняет неделю при переходе года и отсекает будущее в архиве', () => {
    vi.stubEnv('TZ', 'Europe/Moscow');
    const date = new Date(2027, 0, 1);
    const now = new Date(2027, 0, 2, 12);
    expect(buildPeriodQuery(date, 'archive', EMPTY_CALENDAR_FILTERS, now, undefined, 'week')).toMatchObject({
      from: new Date(2026, 11, 28).toISOString(),
      to: now.toISOString(),
    });
    expect(buildPeriodQuery(date, 'announce', EMPTY_CALENDAR_FILTERS, now, undefined, 'day')).toBeNull();
    expect(
      buildPeriodQuery(date, 'announce', EMPTY_CALENDAR_FILTERS, new Date(2026, 11, 1), undefined, 'week'),
    ).toMatchObject({
      from: new Date(2026, 11, 28).toISOString(),
      to: new Date(2027, 0, 4).toISOString(),
    });
  });

  it.each(['-1', '0', '1.5', '1e2', '9007199254740992'])('отбрасывает неверную группу %s', (specialGroupId) => {
    expect(parseCalendarSearchParams(new URLSearchParams({ specialGroupId })).filters.specialGroupId).toBe('');
  });
  it('сохраняет sportId, все даты и страницу без текстового поиска', () => {
    const params = new URLSearchParams('range=all&view=list&sportId=37&page=2');
    const state = parseCalendarSearchParams(params);
    expect(state.filters).toMatchObject({ sportId: '37', search: '' });
    const result = serializeCalendarSearchParams(state, params.toString());
    expect(result.get('range')).toBe('all');
    expect(result.get('page')).toBe('2');
    expect(parseCalendarSearchParams(result).filters.sportId).toBe('37');
  });

  it('восстанавливает все фильтры, режим, вид и месяц без потери посторонних параметров', () => {
    const params = new URLSearchParams({
      search: 'Футбол во дворе',
      specialGroupId: '6',
      sportId: '12',
      format: 'player_game',
      registrationMode: 'application',
      locationType: 'offline',
      beginnerFriendly: 'true',
      sort: 'distance',
      scope: 'archive',
      mode: 'map',
      view: 'list',
      month: '2026-10',
      eventId: '42',
      source: 'invite',
    });
    const state = parseCalendarSearchParams(params);
    expect(state).toEqual({
      filters: {
        search: 'Футбол во дворе',
        specialGroupId: '6',
        sportId: '12',
        format: 'player_game',
        registrationMode: 'application',
        locationType: 'offline',
        beginnerFriendly: 'true',
      },
      scope: 'archive',
      mode: 'map',
      view: 'list',
      month: '2026-10',
      sort: 'distance',
    });
    const result = serializeCalendarSearchParams(state, params.toString());
    expect(parseCalendarSearchParams(result)).toEqual(state);
    expect(result.get('eventId')).toBe('42');
    expect(result.get('source')).toBe('invite');
    expect(result.get('specialGroupId')).toBe('6');
  });

  it.each(['-1', '0', '1.5', '1e2', 'NaN', '9007199254740992', '1<script>'])(
    'отбрасывает неверный sportId %s',
    (sportId) => {
      expect(parseCalendarSearchParams(new URLSearchParams({ sportId })).filters.sportId).toBe('');
    },
  );

  it('отбрасывает неизвестные значения и сохраняет адаптивный выбор вида по умолчанию', () => {
    const state = parseCalendarSearchParams(
      new URLSearchParams({
        format: 'tournament',
        registrationMode: 'paid',
        locationType: 'somewhere',
        scope: 'future',
        mode: 'table',
        view: 'unknown',
        month: '2026-13',
      }),
    );
    expect(state).toEqual({
      filters: EMPTY_CALENDAR_FILTERS,
      scope: 'announce',
      mode: 'list',
      view: undefined,
      month: undefined,
    });
  });

  it('сбрасывает фильтры, сохраняя способ просмотра, месяц и открытую карточку', () => {
    const params = new URLSearchParams(
      'search=бег&sportId=1&locationType=online&mode=map&view=list&month=2026-11&eventId=7',
    );
    const state = parseCalendarSearchParams(params);
    const result = serializeCalendarSearchParams({ ...state, filters: EMPTY_CALENDAR_FILTERS }, params.toString());
    expect(parseCalendarSearchParams(result)).toEqual({ ...state, filters: EMPTY_CALENDAR_FILTERS });
    expect(result.has('search')).toBe(false);
    expect(result.has('sportId')).toBe(false);
    expect(result.has('locationType')).toBe(false);
    expect(result.get('eventId')).toBe('7');
  });

  it('«Для новичков» и «Ближе ко мне» уходят в запрос; без места сортировки по расстоянию нет', () => {
    const filters = { ...EMPTY_CALENDAR_FILTERS, beginnerFriendly: 'true' as const };
    const month = new Date(2026, 9, 1);
    expect(buildPeriodQuery(month, 'announce', filters, month, '55.7558,37.6173')).toMatchObject({
      beginnerFriendly: true,
      near: '55.7558,37.6173',
      sort: 'distance',
    });
    const withoutPlace = buildPeriodQuery(month, 'announce', EMPTY_CALENDAR_FILTERS, month);
    expect(withoutPlace).not.toHaveProperty('near');
    expect(withoutPlace).not.toHaveProperty('sort');
    expect(withoutPlace?.beginnerFriendly).toBeUndefined();
  });

  it('передаёт тип места и фильтры в запрос API, обрезая пробелы только для поиска', () => {
    const { filters } = parseCalendarSearchParams(
      new URLSearchParams({
        search: ' бег ',
        specialGroupId: '6',
        sportId: '5',
        format: 'open_group',
        registrationMode: 'free',
        locationType: 'online',
      }),
    );
    const state = { filters, scope: 'announce' as const, mode: 'calendar' as const };
    expect(serializeCalendarSearchParams(state).get('search')).toBe(' бег ');
    expect(buildPeriodQuery(new Date(2026, 9, 1), 'announce', filters, new Date(2026, 9, 1))).toMatchObject({
      search: 'бег',
      specialGroupId: 6,
      sportId: 5,
      format: 'open_group',
      registrationMode: 'free',
      locationType: 'online',
    });
  });
});

describe('запросы коротких периодов охватывают местный день', () => {
  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('покрывает полный день и неделю в %s', (timeZone) => {
    vi.stubEnv('TZ', timeZone);
    const date = new Date(2026, 9, 31);
    const now = new Date('2026-09-01T00:00:00Z');
    expect(buildPeriodQuery(date, 'announce', EMPTY_CALENDAR_FILTERS, now, undefined, 'day')).toMatchObject({
      from: timeZone === 'Europe/Moscow' ? '2026-10-30T21:00:00.000Z' : '2026-10-30T17:00:00.000Z',
      to: timeZone === 'Europe/Moscow' ? '2026-10-31T21:00:00.000Z' : '2026-10-31T17:00:00.000Z',
    });
    expect(buildPeriodQuery(date, 'announce', EMPTY_CALENDAR_FILTERS, now, undefined, 'week')).toMatchObject({
      from: timeZone === 'Europe/Moscow' ? '2026-10-25T21:00:00.000Z' : '2026-10-25T17:00:00.000Z',
      to: timeZone === 'Europe/Moscow' ? '2026-11-01T21:00:00.000Z' : '2026-11-01T17:00:00.000Z',
    });
  });
});
