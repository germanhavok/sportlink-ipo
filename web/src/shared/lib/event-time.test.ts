import { describe, expect, it } from 'vitest';
import { formatDateTime, MOSCOW_TIME_ZONE } from './event-time';

describe('единое отображение времени', () => {
  const startsAt = '2026-10-20T20:30:00Z';

  it('показывает офлайн в местном времени москвича без пометок', () => {
    const text = formatDateTime(startsAt, { mode: 'event', locationType: 'offline', timeZone: MOSCOW_TIME_ZONE });
    expect(text).toContain('20 октября');
    expect(text).toContain('23:30');
    expect(text).not.toContain('по Москве');
    expect(text).not.toContain('у вас');
  });

  it('показывает местное время и другую дату для Красноярска после полуночи', () => {
    const text = formatDateTime(startsAt, { mode: 'event', locationType: 'offline', timeZone: 'Asia/Krasnoyarsk' });
    expect(text).toContain('21 октября');
    expect(text).not.toMatch(/по Москве|у вас/);
    expect(text).toContain('03:30');
  });

  it('не повторяет дату, если местный день совпадает с московским', () => {
    expect(formatDateTime('2026-10-20T10:00:00Z', { mode: 'event', timeZone: 'Asia/Krasnoyarsk' })).toMatch(/17:00$/);
  });

  it.each([
    [MOSCOW_TIME_ZONE, '20 октября', '23:30'],
    ['Asia/Krasnoyarsk', '21 октября', '03:30'],
  ])('показывает онлайн в %s без метки пользователя', (timeZone, day, time) => {
    const text = formatDateTime(startsAt, { mode: 'event', locationType: 'online', timeZone });
    expect(text).toContain(day);
    expect(text).toContain(time);
    expect(text).not.toContain('ваше время');
    expect(text).not.toContain('по Москве');
  });

  it('учитывает переход назад через границу года', () => {
    const text = formatDateTime('2027-01-01T00:30:00+03:00', { mode: 'event', timeZone: 'America/New_York' });
    expect(text).toContain('31 декабря 2026');
    expect(text).not.toMatch(/по Москве|у вас/);
  });

  it('возвращает календарное значение формы в выбранном поясе', () => {
    expect(formatDateTime(startsAt, { mode: 'input', timeZone: MOSCOW_TIME_ZONE })).toBe('2026-10-20T23:30:00');
    expect(formatDateTime(startsAt, { mode: 'input', timeZone: 'Asia/Krasnoyarsk' })).toBe('2026-10-21T03:30:00');
  });

  it('безопасно обрабатывает отсутствующий и повреждённый timestamp', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime('invalid')).toBe('');
  });
});
