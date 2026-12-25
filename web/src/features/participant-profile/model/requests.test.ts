import { presetsToRanges } from '@/entities/profile';
import { describe, expect, it } from 'vitest';
import {
  buildInterestUpdate,
  buildRadiusUpdate,
  buildReminderUpdate,
  buildTimesUpdate,
  getSportsChanges,
  parseSportIds,
} from './requests';

describe('сборка запросов профиля', () => {
  it('интересы: добавляет новые, убирает снятые, сохранённые не отправляет повторно', () => {
    expect(getSportsChanges([1, 2], parseSportIds(['2', '3', '3']))).toEqual({ toAdd: [3], toRemove: [1] });
    expect(getSportsChanges([], parseSportIds(['5']))).toEqual({ toAdd: [5], toRemove: [] });
    expect(getSportsChanges([4], [])).toEqual({ toAdd: [], toRemove: [4] });
  });

  it('удобное время: чипы → минуты недели, неизвестные значения отбрасываются', () => {
    expect(buildTimesUpdate([], ['weekend_morning', 'unknown'], 'Europe/Moscow')).toEqual({
      preferredTimeRanges: presetsToRanges(['weekend_morning']),
    });
  });

  it('радиус: число км, на последнем шаге знакомства — с отметкой о завершении', () => {
    expect(buildRadiusUpdate('5')).toEqual({ searchRadiusKm: 5 });
    expect(buildRadiusUpdate('20', true)).toEqual({ searchRadiusKm: 20, onboardingCompleted: true });
    expect(() => buildRadiusUpdate('')).toThrow();
  });

  it.each([
    [false, true],
    [true, false],
    [false, false],
  ])(
    'напоминания: сохраняет opt-out (%s, %s) без посторонних полей',
    (eventReminder24hEnabled, eventReminder1hEnabled) => {
      const values = { eventReminder24hEnabled, eventReminder1hEnabled, searchRadiusKm: 20 };
      expect(buildReminderUpdate(values)).toEqual({ eventReminder24hEnabled, eventReminder1hEnabled });
    },
  );

  it('уровень и роли: роли вне шаблона не теряются, неизвестный уровень — «не указан»', () => {
    expect(
      buildInterestUpdate('intermediate', ['goalkeeper'], ['defender', 'legacy'], ['goalkeeper', 'defender']),
    ).toEqual({
      level: 'intermediate',
      roleCodes: ['legacy', 'goalkeeper'],
    });
    expect(buildInterestUpdate(null, [], [], [])).toEqual({ level: null, roleCodes: [] });
    expect(buildInterestUpdate('pro', [], [], []).level).toBeNull();
  });
});
