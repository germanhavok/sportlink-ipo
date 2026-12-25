import { describe, expect, it } from 'vitest';
import { banReasonSchema, buildBanBody, getParticipationActions, removeReasonSchema } from './removeBanSchema';

describe('removeReasonSchema', () => {
  it('принимает причину от 5 символов после обрезки пробелов', () => {
    expect(removeReasonSchema.safeParse('  Нарушил правила встречи  ').success).toBe(true);
    expect(removeReasonSchema.safeParse('12345').success).toBe(true);
  });

  it('отклоняет короткую, пустую и из пробелов причину', () => {
    for (const value of ['', '   ', '1234']) {
      const result = removeReasonSchema.safeParse(value);
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues[0].message).toContain('минимум');
    }
  });

  it('отклоняет причину длиннее 500 символов', () => {
    const result = removeReasonSchema.safeParse('а'.repeat(501));
    expect(result.success).toBe(false);
  });
});

describe('banReasonSchema', () => {
  it('принимает пустую и необязательную причину', () => {
    expect(banReasonSchema.safeParse('').success).toBe(true);
    expect(banReasonSchema.safeParse('   ').success).toBe(true);
  });

  it('отклоняет причину длиннее 500 символов', () => {
    expect(banReasonSchema.safeParse('а'.repeat(501)).success).toBe(false);
  });
});

describe('buildBanBody', () => {
  it('пустая причина не отправляется', () => {
    expect(buildBanBody('   ')).toEqual({});
  });

  it('причина обрезается', () => {
    expect(buildBanBody(' Спам в чате ')).toEqual({ reason: 'Спам в чате' });
  });
});

describe('getParticipationActions', () => {
  it('исключить можно только активную запись', () => {
    for (const status of ['pending', 'confirmed', 'waitlisted'] as const) {
      expect(getParticipationActions(status).remove).toBe(true);
    }
  });

  it('обработанные записи исключить нельзя, заблокировать — можно любого', () => {
    for (const status of ['rejected', 'cancelled', 'removed'] as const) {
      const actions = getParticipationActions(status);
      expect(actions.remove).toBe(false);
      expect(actions.ban).toBe(true);
    }
  });
});
