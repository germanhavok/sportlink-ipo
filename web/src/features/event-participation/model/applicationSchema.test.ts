import { describe, expect, it } from 'vitest';
import { applicationFormInitialValues, applicationFormSchema, buildJoinPayload } from './applicationSchema';

describe('buildJoinPayload', () => {
  it.each([
    { firstTime: true, meetRequest: true },
    { firstTime: true, meetRequest: false },
    { firstTime: false, meetRequest: true },
    { firstTime: false, meetRequest: false },
  ])('передаёт независимые отметки $firstTime/$meetRequest вместе с текстом', (flags) => {
    const values = { ...applicationFormInitialValues, ...flags, message: ' Привет ', answer: ' Да ' };
    expect(buildJoinPayload(applicationFormSchema.parse(values))).toEqual({
      ...flags,
      message: 'Привет',
      answer: 'Да',
    });
  });

  it('omits empty and whitespace-only fields', () => {
    expect(buildJoinPayload({ message: '', answer: '   ' })).toEqual({});
  });

  it('trims values and keeps filled ones', () => {
    expect(buildJoinPayload({ message: '  Привет ', answer: 'Да' })).toEqual({ message: 'Привет', answer: 'Да' });
  });

  it('sends only the filled field', () => {
    expect(buildJoinPayload({ message: '', answer: 'Да' })).toEqual({ answer: 'Да' });
  });
});

describe('applicationFormSchema', () => {
  it('отклоняет строковые флаги вместо boolean', () => {
    expect(applicationFormSchema.safeParse({ ...applicationFormInitialValues, firstTime: 'false' }).success).toBe(
      false,
    );
    expect(applicationFormSchema.safeParse({ ...applicationFormInitialValues, meetRequest: 'true' }).success).toBe(
      false,
    );
  });

  it('accepts exactly 500 characters and rejects 501', () => {
    expect(applicationFormSchema.safeParse({ message: 'а'.repeat(500), answer: '' }).success).toBe(true);
    expect(applicationFormSchema.safeParse({ message: 'а'.repeat(501), answer: '' }).success).toBe(false);
    expect(applicationFormSchema.safeParse({ message: '', answer: 'а'.repeat(501) }).success).toBe(false);
  });

  it('counts the trimmed length', () => {
    expect(applicationFormSchema.safeParse({ message: ` ${'а'.repeat(500)} `, answer: '' }).success).toBe(true);
  });
});
