import { normalizeTimeRanges, presetsToRanges, rangesToPresets } from '@/entities/profile';
import { moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';
import { describe, expect, it } from 'vitest';
import {
  createFirstVisitDraft,
  getDraftTimeRanges as getZonedDraftTimeRanges,
  isQuizAnswerValid,
  parseFirstVisitDraft,
  resolveFirstVisitDraft,
  toggleSport,
  toggleTimePreset,
  type IFirstVisitDraft,
} from './draft';

const getDraftTimeRanges = (draft: IFirstVisitDraft) => getZonedDraftTimeRanges(draft, 'Europe/Moscow');

const completeDraft = (): IFirstVisitDraft => ({
  ...createFirstVisitDraft(),
  id: 'guest-answers',
  step: 4,
  sportIds: [1],
  timePresets: ['weekday_evening'],
  radiusKm: 5,
  levels: { 1: 'beginner' },
  saveRequested: true,
});

/** Черновик первой версии: только точные интервалы, без чипов. */
const legacyDraft = (timeRanges: IFirstVisitDraft['timeRanges']) => {
  const { timePresets, isExactTime, ...rest } = completeDraft();
  expect([timePresets, isExactTime]).toEqual([['weekday_evening'], false]);
  return { ...rest, version: 1, timeRanges };
};

describe('Владелец черновика знакомства', () => {
  it('скрывает привязанные ответы от другого аккаунта и от гостя', () => {
    const draft = parseFirstVisitDraft(JSON.stringify({ ...completeDraft(), ownerUserId: 42 }));

    expect(draft).not.toBeNull();
    expect(resolveFirstVisitDraft(draft, 42)).toBe(draft);
    expect(resolveFirstVisitDraft(draft, 43)).toBeNull();
    expect(resolveFirstVisitDraft(draft)).toBeNull();
  });

  it('сохраняет намерение гостя при первом входе и привязке к аккаунту', () => {
    const guest = parseFirstVisitDraft(JSON.stringify(completeDraft()));

    expect(guest).toMatchObject({ ownerUserId: null, saveRequested: true });
    expect(resolveFirstVisitDraft(guest)).toBe(guest);
    expect(resolveFirstVisitDraft(guest, 42)).toBe(guest);

    const bound = parseFirstVisitDraft(JSON.stringify({ ...guest, ownerUserId: 42 }));
    expect(bound).toMatchObject({ ownerUserId: 42, saveRequested: true, levels: { 1: 'beginner' } });
  });

  it('сохраняет старые ответы без владельца, но отключает автоматическое применение', () => {
    const { ownerUserId, ...legacy } = completeDraft();
    expect(ownerUserId).toBeNull();

    expect(parseFirstVisitDraft(JSON.stringify(legacy))).toMatchObject({
      ownerUserId: null,
      saveRequested: false,
      sportIds: [1],
      levels: { 1: 'beginner' },
    });
  });

  it.each([0, -1, 1.5, '42', Number.MAX_SAFE_INTEGER + 1])('отбрасывает недопустимого владельца %s', (ownerUserId) => {
    expect(parseFirstVisitDraft(JSON.stringify({ ...completeDraft(), ownerUserId }))).toBeNull();
  });

  it('не применяет запрос сохранения без ответа об уровне', () => {
    expect(parseFirstVisitDraft(JSON.stringify({ ...completeDraft(), levels: {} }))).toBeNull();
  });

  it('отключает применение старого черновика без данных об уровне', () => {
    const { levels, ...legacy } = { ...completeDraft(), ownerUserId: 42 };
    expect(levels).toEqual({ 1: 'beginner' });

    expect(parseFirstVisitDraft(JSON.stringify(legacy))).toMatchObject({
      ownerUserId: 42,
      saveRequested: false,
      levels: {},
    });
  });
});

describe('Удобное время в черновике', () => {
  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])(
    'переводит чипы и точный интервал через границу недели в %s',
    (timeZone) => {
      const draft: IFirstVisitDraft = {
        ...toggleTimePreset(createFirstVisitDraft(), 'weekend_evening', true),
        isExactTime: true,
        timeRanges: [{ id: 0, days: '0', from: '01:00', to: '02:00' }],
      };
      const stored = getZonedDraftTimeRanges(draft, timeZone);
      const local = normalizeTimeRanges(moscowToLocalWeeklyRanges(stored, timeZone));
      expect(local).toEqual([{ from: 60, to: 120 }, ...presetsToRanges(['weekend_evening'])]);
      expect(rangesToPresets(local)).toEqual(['weekend_evening']);
      expect(stored).toContainEqual(timeZone === 'Europe/Moscow' ? { from: 60, to: 120 } : { from: 9900, to: 9960 });
    },
  );

  it('переводит выбранные чипы в диапазоны и обратно без потерь', () => {
    let draft = toggleTimePreset(createFirstVisitDraft(), 'weekend_evening', true);
    draft = toggleTimePreset(draft, 'weekday_morning', true);

    expect(draft.timePresets).toEqual(['weekday_morning', 'weekend_evening']);
    expect(isQuizAnswerValid(draft, 'times')).toBe(true);
    expect(getDraftTimeRanges(draft)).toEqual(presetsToRanges(['weekday_morning', 'weekend_evening']));
    expect(rangesToPresets(getDraftTimeRanges(draft))).toEqual(['weekday_morning', 'weekend_evening']);

    draft = toggleTimePreset(draft, 'weekday_morning', false);
    expect(draft.timePresets).toEqual(['weekend_evening']);
  });

  it('без выбранного времени шаг не готов', () => {
    expect(isQuizAnswerValid(createFirstVisitDraft(), 'times')).toBe(false);
    expect(getDraftTimeRanges(createFirstVisitDraft())).toEqual([]);
  });

  it('«Указать точно» сохраняет точные интервалы вместе с чипами', () => {
    const draft: IFirstVisitDraft = {
      ...toggleTimePreset(createFirstVisitDraft(), 'weekend_morning', true),
      isExactTime: true,
      timeRanges: [{ id: 0, days: '1', from: '19:30', to: '21:00' }],
    };

    expect(isQuizAnswerValid(draft, 'times')).toBe(true);
    expect(getDraftTimeRanges(draft)).toEqual([
      { from: 1440 + 19 * 60 + 30, to: 1440 + 21 * 60 },
      ...presetsToRanges(['weekend_morning']),
    ]);

    const restored = parseFirstVisitDraft(JSON.stringify({ ...draft, id: 'exact-answers' }));
    expect(restored).toMatchObject({ isExactTime: true, timePresets: ['weekend_morning'] });
    expect(restored && getDraftTimeRanges(restored)).toEqual(getDraftTimeRanges(draft));
  });

  it('точное время без чипов — тоже ответ, а ошибочный интервал не пропускает дальше', () => {
    const exact = (from: string, to: string): IFirstVisitDraft => ({
      ...createFirstVisitDraft(),
      isExactTime: true,
      timeRanges: [{ id: 0, days: 'weekdays', from, to }],
    });

    expect(isQuizAnswerValid(exact('07:00', '08:00'), 'times')).toBe(true);
    expect(isQuizAnswerValid(exact('21:00', '20:00'), 'times')).toBe(false);
    expect(isQuizAnswerValid({ ...exact('21:00', ''), timePresets: ['weekday_evening'] }, 'times')).toBe(false);
  });

  it('скрытые точные интервалы не учитываются', () => {
    const draft: IFirstVisitDraft = {
      ...createFirstVisitDraft(),
      timePresets: ['weekday_evening'],
      isExactTime: false,
      timeRanges: [{ id: 0, days: '1', from: '07:00', to: '08:00' }],
    };

    expect(getDraftTimeRanges(draft)).toEqual(presetsToRanges(['weekday_evening']));
  });
});

describe('Черновик первой версии', () => {
  it('читается без падения и переносит точные интервалы в «Указать точно»', () => {
    const exactRanges = [{ id: 0, days: 'daily', from: '09:00', to: '10:00' }];
    const draft = parseFirstVisitDraft(JSON.stringify(legacyDraft(exactRanges)));

    expect(draft).toMatchObject({
      version: 2,
      timePresets: [],
      isExactTime: true,
      timeRanges: exactRanges,
      saveRequested: true,
    });
    expect(draft && isQuizAnswerValid(draft, 'times')).toBe(true);
  });

  it('интервалы, совпадающие с чипами, становятся чипами', () => {
    const draft = parseFirstVisitDraft(
      JSON.stringify(legacyDraft([{ id: 0, days: 'weekdays', from: '17:00', to: '23:00' }])),
    );

    expect(draft).toMatchObject({ timePresets: ['weekday_evening'], isExactTime: false });
    expect(draft && getDraftTimeRanges(draft)).toEqual(presetsToRanges(['weekday_evening']));
  });

  it('пустая форма времени открывает выбор чипами', () => {
    const draft = parseFirstVisitDraft(
      JSON.stringify({ ...legacyDraft([{ id: 0, days: 'daily', from: '', to: '' }]), saveRequested: false }),
    );

    expect(draft).toMatchObject({ timePresets: [], isExactTime: false });
  });

  it('отбрасывает повреждённые чипы новой версии', () => {
    expect(parseFirstVisitDraft(JSON.stringify({ ...completeDraft(), timePresets: ['night'] }))).toBeNull();
    expect(parseFirstVisitDraft(JSON.stringify({ ...completeDraft(), isExactTime: 'yes' }))).toBeNull();
  });
});

describe('Выбор видов спорта', () => {
  it('выбирает несколько видов и при снятии забывает уровень', () => {
    let draft = toggleSport(createFirstVisitDraft(), 3, true);
    draft = toggleSport(draft, 1, true);
    draft = toggleSport(draft, 3, true);
    expect(draft.sportIds).toEqual([3, 1]);

    draft = toggleSport({ ...draft, levels: { 1: 'advanced', 3: 'beginner' } }, 3, false);
    expect(draft).toMatchObject({ sportIds: [1], levels: { 1: 'advanced' } });
  });
});
