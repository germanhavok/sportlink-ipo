import { describe, expect, it } from 'vitest';
import {
  fromZonedInput,
  getEventInputTimeZone,
  getZonedDateTime,
  getZonedQuickDates,
  getZonedTimeSlots,
  toZonedInput,
} from './zoned-input';

describe('ввод времени мероприятия', () => {
  it.each([
    ['Europe/Moscow', '2026-10-24T21:30:00.000Z'],
    ['Asia/Krasnoyarsk', '2026-10-24T17:30:00.000Z'],
  ])('офлайн вводится в поясе браузера %s', (browserTimeZone, expected) => {
    const timeZone = getEventInputTimeZone('offline', browserTimeZone);
    expect(fromZonedInput('2026-10-25T00:30', timeZone)).toBe(expected);
  });

  it('онлайн использует пояс пользователя и сохраняет момент при смене формата', () => {
    const instant = '2026-10-24T21:30:17.123Z';
    const onlineZone = getEventInputTimeZone('online', 'Asia/Krasnoyarsk');
    expect(toZonedInput(instant, onlineZone)).toBe('2026-10-25T04:30:17.123');
    expect(fromZonedInput(toZonedInput(instant, onlineZone), onlineZone)).toBe(instant);
    expect(fromZonedInput(toZonedInput(instant, 'Europe/Moscow'), 'Europe/Moscow')).toBe(instant);
  });

  it('при переходе полуночи быстрые даты и ограничение прошлого используют пояс ввода', () => {
    const now = new Date('2026-10-24T20:30:00Z');
    expect(getZonedDateTime(now, 'Europe/Moscow')?.date).toBe('2026-10-24');
    expect(getZonedQuickDates(now, 'Asia/Krasnoyarsk')[0]?.date).toBe('2026-10-25');
    const slots = getZonedTimeSlots({ date: '2026-10-25', now, minNow: true }, 'Asia/Krasnoyarsk');
    expect(slots[0]).toBe('03:45');
  });

  it('сохраняет нулевые миллисекунды и отклоняет несуществующие даты', () => {
    expect(fromZonedInput('2026-10-25T00:30:17.000', 'Europe/Moscow')).toBe('2026-10-24T21:30:17.000Z');
    expect(fromZonedInput('2026-02-30T12:00')).toBeNull();
    expect(fromZonedInput('2026-03-29T02:30', 'Europe/Berlin')).toBeNull();
  });
});
