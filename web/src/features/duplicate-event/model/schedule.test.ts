import { parseMoscowIso } from '@/shared/lib/datetime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getRepeatStartsAt, getWeeklyStartsAt, toDuplicateEventBody } from './schedule';
import { duplicateEventSchema } from './schema';

afterEach(() => vi.useRealTimers());

describe('повтор мероприятия', () => {
  const source = {
    id: 42,
    title: 'Ночная встреча',
    startsAt: '2026-12-26T23:30:00+03:00',
    endsAt: '2026-12-27T01:15:00+03:00',
  };

  it.each([1, 2] as const)(
    'сдвигает исходную дату на %s неделю через границу года, сохраняя московское время',
    (weeks) => {
      const startsAt = getRepeatStartsAt(source.startsAt, weeks);
      expect(parseMoscowIso(startsAt)).toEqual({ date: weeks === 1 ? '2027-01-02' : '2027-01-09', time: '23:30' });
      const body = toDuplicateEventBody(source, startsAt);
      expect(body.startsAt).toBe(startsAt);
      expect(parseMoscowIso(body.endsAt)).toEqual({ date: weeks === 1 ? '2027-01-03' : '2027-01-10', time: '01:15' });
      expect(Date.parse(body.endsAt!) - Date.parse(startsAt)).toBe(105 * 60_000);
    },
  );

  it('сохраняет время при исходной дате в UTC и не придумывает отсутствующее окончание', () => {
    const startsAt = getRepeatStartsAt('2026-10-24T21:30:00Z', 1);
    expect(parseMoscowIso(startsAt)).toEqual({ date: '2026-11-01', time: '00:30' });
    expect(toDuplicateEventBody({ ...source, endsAt: null }, startsAt)).toEqual({ startsAt });
  });

  it('при переносе на произвольную дату сохраняет длительность исходного мероприятия', () => {
    const startsAt = '2027-02-14T09:00:00+03:00';
    expect(parseMoscowIso(toDuplicateEventBody(source, startsAt).endsAt)).toEqual({
      date: '2027-02-14',
      time: '10:45',
    });
  });

  it('проверяет дату заново при отправке: прошедшая, текущая и некорректная запрещены', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-20T07:00:00Z'));
    for (const startsAt of [
      '',
      'не дата',
      '2026-10-20T10:00:00',
      '2026-10-20T09:59:00+03:00',
      '2026-10-20T10:00:00+03:00',
    ]) {
      expect(duplicateEventSchema.safeParse({ startsAt, weekly: false, count: '4' }).success).toBe(false);
    }
    const values = { startsAt: '2026-10-20T10:01:00+03:00', weekly: false, count: '4' };
    expect(duplicateEventSchema.safeParse(values).success).toBe(true);
    vi.setSystemTime(new Date('2026-10-20T07:02:00Z'));
    expect(duplicateEventSchema.safeParse(values).success).toBe(false);
  });
});

describe('еженедельное расписание', () => {
  it.each(['online', 'offline'])('сохраняет местное время %s-встречи при переходе на летнее время', (locationType) => {
    expect(getWeeklyStartsAt('2027-03-21T09:00:00Z', 3, locationType, 'Europe/Berlin')).toEqual([
      '2027-03-21T09:00:00Z',
      '2027-03-28T08:00:00.000Z',
      '2027-04-04T08:00:00.000Z',
    ]);
  });

  it.each(['online', 'offline'])(
    'отклоняет всю серию %s, если местное время одного повтора не существует',
    (locationType) => {
      expect(getWeeklyStartsAt('2027-03-21T01:30:00Z', 3, locationType, 'Europe/Berlin')).toEqual([]);
      for (const count of [0, 13, 1.5, NaN]) expect(getWeeklyStartsAt('2027-03-21T09:00:00Z', count)).toEqual([]);
    },
  );
});
