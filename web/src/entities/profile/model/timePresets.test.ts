import { describe, expect, it } from 'vitest';
import { applyTimePresets, presetsToRanges, rangesToPresets, TIME_PRESETS, type ITimePreset } from './timePresets';

const allCombinations = (): ITimePreset[][] =>
  Array.from({ length: 2 ** TIME_PRESETS.length }, (_, mask) => TIME_PRESETS.filter((_, bit) => mask & (1 << bit)));

describe('чипы удобного времени ↔ минуты недели', () => {
  it('переводит каждый чип по таблице контракта', () => {
    expect(presetsToRanges(['weekday_morning'])).toEqual([
      { from: 360, to: 720 },
      { from: 1800, to: 2160 },
      { from: 3240, to: 3600 },
      { from: 4680, to: 5040 },
      { from: 6120, to: 6480 },
    ]);
    expect(presetsToRanges(['weekday_evening'])).toEqual([
      { from: 1020, to: 1380 },
      { from: 2460, to: 2820 },
      { from: 3900, to: 4260 },
      { from: 5340, to: 5700 },
      { from: 6780, to: 7140 },
    ]);
    expect(presetsToRanges(['weekend_morning'])).toEqual([
      { from: 7560, to: 7920 },
      { from: 9000, to: 9360 },
    ]);
    expect(presetsToRanges(['weekend_afternoon'])).toEqual([
      { from: 7920, to: 8220 },
      { from: 9360, to: 9660 },
    ]);
    expect(presetsToRanges(['weekend_evening'])).toEqual([
      { from: 8220, to: 8580 },
      { from: 9660, to: 10020 },
    ]);
  });

  it('склеивает соседние чипы, как сервер: выходные утро + день = сб и вс 6–17', () => {
    expect(presetsToRanges(['weekend_afternoon', 'weekend_morning'])).toEqual([
      { from: 7560, to: 8220 },
      { from: 9000, to: 9660 },
    ]);
  });

  it('туда-обратно сохраняет выбор для всех 32 сочетаний чипов', () => {
    for (const presets of allCombinations()) {
      expect(rangesToPresets(presetsToRanges(presets))).toEqual(presets);
    }
  });

  it('чип не выбран, если покрыта только часть его диапазонов', () => {
    expect(rangesToPresets([{ from: 7560, to: 7920 }])).toEqual([]);
    expect(rangesToPresets([])).toEqual([]);
  });
});

describe('applyTimePresets', () => {
  it('заменяет диапазоны чипов и не трогает время вне чипов', () => {
    const tuesdayNight = { from: 1440 + 23 * 60, to: 2880 };
    const current = [...presetsToRanges(['weekday_morning']), tuesdayNight];

    expect(applyTimePresets(current, ['weekend_evening'])).toEqual([
      tuesdayNight,
      ...presetsToRanges(['weekend_evening']),
    ]);
    expect(applyTimePresets(current, [])).toEqual([tuesdayNight]);
  });

  it('сохраняет точные интервалы, не образующие полный пресет', () => {
    expect(applyTimePresets([{ from: 7800, to: 7980 }], [])).toEqual([{ from: 7800, to: 7980 }]);
    expect(applyTimePresets([{ from: 300, to: 420 }], [])).toEqual([{ from: 300, to: 420 }]);
  });
});
