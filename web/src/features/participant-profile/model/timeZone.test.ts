import { normalizeTimeRanges, presetsToRanges, rangesToPresets, TIME_PRESETS } from '@/entities/profile';
import { localToMoscowWeeklyRanges, moscowToLocalWeeklyRanges } from '@/shared/lib/weekly-time';
import { describe, expect, it } from 'vitest';
import { customTimesToRanges, getCustomTimeValues } from './customTimes';
import { buildTimesUpdate } from './requests';

const reference = new Date('2026-10-20T12:00:00Z');

describe('местные интервалы ↔ московские минуты недели', () => {
  it.each(['Europe/Moscow', 'Asia/Krasnoyarsk'])('распознаёт все сочетания пресетов после сохранения в %s', (zone) => {
    for (let mask = 0; mask < 2 ** TIME_PRESETS.length; mask++) {
      const selected = TIME_PRESETS.filter((_, index) => mask & (1 << index));
      const local = presetsToRanges(selected);
      const saved = localToMoscowWeeklyRanges(local, zone, reference);
      expect(rangesToPresets(moscowToLocalWeeklyRanges(saved, zone, reference))).toEqual(selected);
      expect(normalizeTimeRanges(moscowToLocalWeeklyRanges(saved, zone, reference))).toEqual(local);
      expect(buildTimesUpdate(saved, selected, zone).preferredTimeRanges).toEqual(saved);
    }
  });

  it('разделяет местное утро понедельника через воскресенье и границу недели', () => {
    const local = [{ from: 60, to: 300 }];
    const saved = localToMoscowWeeklyRanges(local, 'Asia/Krasnoyarsk', reference);
    expect(saved).toEqual([
      { from: 0, to: 60 },
      { from: 9900, to: 10080 },
    ]);
    expect(normalizeTimeRanges(moscowToLocalWeeklyRanges(saved, 'Asia/Krasnoyarsk', reference))).toEqual(local);
  });

  it('разделяет московский вечер воскресенья на местное воскресенье и понедельник', () => {
    expect(moscowToLocalWeeklyRanges([{ from: 9780, to: 10020 }], 'Asia/Krasnoyarsk', reference)).toEqual([
      { from: 0, to: 180 },
      { from: 10020, to: 10080 },
    ]);
  });

  it('сохраняет и открывает точные местные интервалы без повторного сдвига', () => {
    const values = [{ id: 0, days: '0', from: '01:00', to: '05:00' }];
    const saved = customTimesToRanges(values, 'Asia/Krasnoyarsk');
    expect(saved).toEqual([
      { from: 0, to: 60 },
      { from: 9900, to: 10080 },
    ]);
    expect(getCustomTimeValues(saved, 'Asia/Krasnoyarsk')).toEqual(values);
    expect(customTimesToRanges(getCustomTimeValues(saved, 'Asia/Krasnoyarsk'), 'Asia/Krasnoyarsk')).toEqual(saved);
  });
});
