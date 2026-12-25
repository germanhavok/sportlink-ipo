import { describe, expect, it } from 'vitest';
import {
  customTimesToRanges as convertCustomTimes,
  getCustomTimeValues as convertStoredTimes,
  type ICustomTimeRange,
} from './customTimes';

const customTimesToRanges = (values: readonly ICustomTimeRange[]) => convertCustomTimes(values, 'Europe/Moscow');
const getCustomTimeValues = (ranges: Parameters<typeof convertStoredTimes>[0]) =>
  convertStoredTimes(ranges, 'Europe/Moscow');

const interval: ICustomTimeRange = { id: 0, days: 'weekdays', from: '18:15', to: '20:45' };

describe('customTimesToRanges', () => {
  it('сохраняет точное время по будням в минутах московской недели', () => {
    expect(customTimesToRanges([interval])).toEqual(
      [0, 1, 2, 3, 4].map((day) => ({ from: day * 1440 + 1095, to: day * 1440 + 1245 })),
    );
  });

  it('склеивает пересечения и сохраняет конец воскресенья на границе недели', () => {
    expect(
      customTimesToRanges([
        { ...interval, days: '6', from: '22:30', to: '23:30' },
        { ...interval, id: 1, days: '6', from: '23:00', to: '00:00' },
      ]),
    ).toEqual([{ from: 9990, to: 10080 }]);
  });

  it.each([
    { ...interval, from: '' },
    { ...interval, to: '' },
    { ...interval, from: '25:00' },
    { ...interval, from: '9:00' },
    { ...interval, to: '18:15' },
    { ...interval, to: '17:00' },
    { ...interval, days: '7' },
  ])('не отправляет некорректное время в API: %j', (value) => {
    expect(() => customTimesToRanges([value])).toThrow();
  });

  it('не отправляет пустой список интервалов', () => {
    expect(() => customTimesToRanges([])).toThrow();
  });
});

describe('getCustomTimeValues', () => {
  it.each([
    [{ from: 1147, to: 1292 }],
    [
      { from: 1380, to: 1565 },
      { from: 9990, to: 10080 },
    ],
    [{ from: 0, to: 10080 }],
  ])('сохраняет прежние интервалы при открытии и повторном сохранении: %j', (...ranges) => {
    expect(customTimesToRanges(getCustomTimeValues(ranges))).toEqual(ranges);
  });

  it('предлагает пустые поля для профиля без времени', () => {
    expect(() => customTimesToRanges(getCustomTimeValues([]))).toThrow();
  });
});
