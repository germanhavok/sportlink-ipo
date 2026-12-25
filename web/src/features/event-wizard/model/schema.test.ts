import { describe, expect, it } from 'vitest';
import { FORMATS, filledValues, now } from './fixtures.test-utils';
import { createEventWizardSchema, createWhenStepSchema, whatStepSchema, whereStepSchema } from './schema';
import { getFirstInvalidStep, getNextStep, getStepForField } from './steps';
import type { IEventWizardValues } from './values';

const fullSchema = createEventWizardSchema({ now, formats: FORMATS });

const issuePaths = (values: IEventWizardValues) => {
  const result = fullSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('шаги мастера', () => {
  it('«Что»: вид спорта из справочника или свой вариант 2..60 символов — ровно одно', () => {
    expect(whatStepSchema.safeParse({ sportId: 1, customSportName: '' }).success).toBe(true);
    expect(whatStepSchema.safeParse({ sportId: null, customSportName: '  Падел ' }).success).toBe(true);
    expect(whatStepSchema.safeParse({ sportId: null, customSportName: ' П ' }).success).toBe(false);
    expect(whatStepSchema.safeParse({ sportId: null, customSportName: '' }).success).toBe(false);
    expect(whatStepSchema.safeParse({ sportId: 1, customSportName: 'Падел' }).success).toBe(false);
  });

  it('«Когда»: начало в прошлом — ошибка; нужна длительность или окончание позже начала', () => {
    const when = createWhenStepSchema(now);
    const base = { startsAt: '2026-10-25T10:00:00+03:00', durationMinutes: 90, endsAt: '', allowLateJoin: false };

    expect(when.safeParse(base).success).toBe(true);
    expect(when.safeParse({ ...base, startsAt: '2026-10-19T11:00:00+03:00' }).success).toBe(false);
    expect(when.safeParse({ ...base, durationMinutes: null }).success).toBe(false);
    expect(when.safeParse({ ...base, durationMinutes: 10 }).success).toBe(false);
    expect(when.safeParse({ ...base, durationMinutes: null, endsAt: '2026-10-25T09:00:00+03:00' }).success).toBe(false);
    expect(when.safeParse({ ...base, durationMinutes: null, endsAt: '2026-10-25T12:00:00+03:00' }).success).toBe(true);
  });

  it('«Где»: офлайн без координат — ошибка, онлайн без адреса — можно', () => {
    const offline = {
      locationType: 'offline',
      location: 'Москва, Лужники',
      latitude: null,
      longitude: null,
      onlineLink: '',
    };
    expect(whereStepSchema.safeParse(offline).success).toBe(false);
    expect(whereStepSchema.safeParse({ ...offline, latitude: 55.7, longitude: 37.5 }).success).toBe(true);
    expect(
      whereStepSchema.safeParse({ ...offline, locationType: 'online', location: '', onlineLink: 'discord.gg/abc' })
        .success,
    ).toBe(true);
    expect(whereStepSchema.safeParse({ ...offline, locationType: 'online', location: '' }).success).toBe(false);
  });

  it('«Далее» не уходит с шага с ошибкой; ошибки ведут на свой шаг', () => {
    const values = filledValues();
    expect(getNextStep({ current: 'where', values }, { now })).toBe('description');
    expect(getNextStep({ current: 'where', values: { ...values, latitude: null } }, { now })).toBe('where');
    expect(getNextStep({ current: 'review', values }, { now })).toBe('review');

    expect(getFirstInvalidStep(values, { now, formats: FORMATS })).toBeNull();
    const formats = FORMATS;
    expect(getFirstInvalidStep({ ...values, format: 'team', registrationMode: 'free' }, { now, formats })).toBe(
      'review',
    );
    expect(
      getFirstInvalidStep({ ...values, title: '', format: 'team', registrationMode: 'free' }, { now, formats }),
    ).toBe('description');
    expect(getStepForField('latitude')).toBe('where');
    expect(getStepForField('roles.0.name')).toBe('review');
  });
});

describe('блоки настроек и правила формата', () => {
  it('командный формат — только по заявке', () => {
    expect(issuePaths(filledValues({ format: 'team' }))).toEqual([]);
    expect(issuePaths(filledValues({ format: 'team', registrationMode: 'free' }))).toContain('registrationMode');
  });

  it('один на один требует уровень и 2–4 участника', () => {
    const headToHead = filledValues({ format: 'head_to_head', minParticipants: 2, maxParticipants: 4 });
    expect(issuePaths(headToHead)).toEqual(['levelMin']);
    expect(issuePaths({ ...headToHead, levelMin: 'beginner', maxParticipants: 5 })).toEqual(['maxParticipants']);
  });

  it('проверяет пары «от ≤ до» и команды только для командных форматов', () => {
    expect(issuePaths(filledValues({ levelMin: 'advanced', levelMax: 'beginner' }))).toEqual(['levelMax']);
    expect(issuePaths(filledValues({ minAge: 18, maxAge: 16 }))).toEqual(['maxAge']);
    expect(issuePaths(filledValues({ teamCount: 2, teamSize: 7 }))).toEqual(['teamCount']);
  });

  it('передаёт роли без клиентских проверок, ограничивает «Что взять»', () => {
    const goalkeeper = { code: 'goalkeeper', name: 'Вратарь', capacity: 1 };
    expect(issuePaths(filledValues({ roles: [goalkeeper] }))).toEqual([]);
    for (const code of ['Вратарь', 'Goal-keeper', 'a'.repeat(41), '']) {
      expect(issuePaths(filledValues({ roles: [{ ...goalkeeper, code }] }))).toEqual([]);
    }
    for (const roles of [
      [{ ...goalkeeper, name: '', capacity: 0 }],
      [{ ...goalkeeper, name: ' роль '.repeat(20), capacity: 51 }],
      [{ ...goalkeeper, capacity: -1.5 }],
      [{ ...goalkeeper, capacity: NaN }],
      Array.from({ length: 11 }, () => goalkeeper),
    ]) {
      expect(fullSchema.parse(filledValues({ roles })).roles).toEqual(roles);
    }
    expect(issuePaths(filledValues({ equipment: Array.from({ length: 21 }, (_, i) => `Пункт ${i}`) }))).toEqual([
      'equipment',
    ]);
  });
});
