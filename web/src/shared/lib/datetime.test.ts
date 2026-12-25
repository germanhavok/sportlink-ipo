import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDateTimeRu,
  getQuickDates,
  getTimeSlots,
  inOneWeek,
  isInPast,
  parseMoscowIso,
  toMoscowDateTime,
  toMoscowIso,
} from './datetime';

// Пятница, 24 октября 2025, 12:30 по Москве (09:30 UTC).
const FRIDAY_NOON = new Date('2025-10-24T09:30:00Z');

describe('toMoscowIso / parseMoscowIso', () => {
  it('собирает ISO с московским смещением', () => {
    expect(toMoscowIso('2025-10-25', '10:00')).toBe('2025-10-25T10:00:00+03:00');
  });

  it('отвергает несуществующую дату и время', () => {
    expect(toMoscowIso('2025-02-31', '10:00')).toBeNull();
    expect(toMoscowIso('2025-10-25', '24:00')).toBeNull();
  });

  it('пересчитывает ISO с другим смещением в Москву и переносит дату через полночь', () => {
    expect(parseMoscowIso('2025-10-24T22:30:00Z')).toEqual({ date: '2025-10-25', time: '01:30' });
    expect(parseMoscowIso('2025-10-25T10:00:00+03:00')).toEqual({ date: '2025-10-25', time: '10:00' });
  });

  it('не принимает строку без смещения', () => {
    expect(parseMoscowIso('2025-10-25T10:00')).toBeNull();
    expect(parseMoscowIso('')).toBeNull();
  });

  it('не зависит от часового пояса процесса', () => {
    expect(toMoscowDateTime(new Date('2025-12-31T21:00:00Z'))).toEqual({ date: '2026-01-01', time: '00:00' });
  });
});

describe('formatDateTimeRu', () => {
  it('выводит день недели, число, месяц и время по-русски', () => {
    expect(formatDateTimeRu('2025-10-25T10:00:00+03:00')).toBe('суббота, 25 октября, 10:00');
  });

  it('показывает московскую дату после полуночи, когда в UTC ещё предыдущий день', () => {
    expect(toMoscowDateTime('2026-10-20T21:30:00Z')).toEqual({ date: '2026-10-21', time: '00:30' });
    expect(formatDateTimeRu('2026-10-20T21:30:00Z')).toBe('среда, 21 октября, 00:30');
  });

  it('для нечитаемого значения возвращает null', () => {
    expect(formatDateTimeRu('вчера')).toBeNull();
    expect(formatDateTimeRu(null)).toBeNull();
  });
});

describe('getQuickDates', () => {
  it('считает «Сб» и «Вс» от текущей даты', () => {
    expect(getQuickDates(FRIDAY_NOON)).toEqual([
      { key: 'today', label: 'Сегодня', date: '2025-10-24' },
      { key: 'tomorrow', label: 'Завтра', date: '2025-10-25' },
      { key: 'sunday', label: 'Вс', date: '2025-10-26' },
    ]);
  });

  it('берёт московскую дату, а не UTC: в 23:30 UTC в пятницу в Москве уже суббота', () => {
    const quick = getQuickDates(new Date('2025-10-24T23:30:00Z'));
    expect(quick[0]).toEqual({ key: 'today', label: 'Сегодня', date: '2025-10-25' });
    expect(quick.find((item) => item.key === 'saturday')).toBeUndefined();
  });

  it('в воскресенье «Сб» — следующая суббота', () => {
    const quick = getQuickDates(new Date('2025-10-26T09:00:00Z'));
    expect(quick.find((item) => item.key === 'saturday')?.date).toBe('2025-11-01');
  });
});

describe('addDays / inOneWeek', () => {
  it('переходит через границу месяца и года', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(inOneWeek('2025-10-27')).toBe('2025-11-03');
  });
});

describe('getTimeSlots', () => {
  it('даёт сетку по 15 минут на сутки', () => {
    const slots = getTimeSlots();
    expect(slots).toHaveLength(96);
    expect(slots[0]).toBe('00:00');
    expect(slots[95]).toBe('23:45');
  });

  it('при minNow сегодня оставляет только время после «сейчас»', () => {
    const slots = getTimeSlots({ date: '2025-10-24', now: FRIDAY_NOON, minNow: true });
    expect(slots[0]).toBe('12:45');
  });

  it('при minNow для прошедшей даты слотов нет, для будущей — вся сетка', () => {
    expect(getTimeSlots({ date: '2025-10-23', now: FRIDAY_NOON, minNow: true })).toEqual([]);
    expect(getTimeSlots({ date: '2025-10-25', now: FRIDAY_NOON, minNow: true })).toHaveLength(96);
  });
});

describe('isInPast', () => {
  it('сравнивает с учётом смещения', () => {
    expect(isInPast('2025-10-24T12:00:00+03:00', FRIDAY_NOON)).toBe(true);
    expect(isInPast('2025-10-24T13:00:00+03:00', FRIDAY_NOON)).toBe(false);
  });
});

describe('getTimeSlots поздним вечером', () => {
  it('после 23:45 с minNow на сегодня слотов нет', () => {
    const late = new Date('2025-10-24T20:50:00Z'); // 23:50 по Москве
    expect(getTimeSlots({ date: '2025-10-24', now: late, minNow: true })).toEqual([]);
  });
});
