import { describe, expect, it } from 'vitest';
import { parseEventId } from './eventId';

describe('идентификатор публичной карточки', () => {
  it('принимает только однозначный положительный int4 без усечения', () => {
    expect(parseEventId('42')).toBe(42);
    expect(parseEventId('2147483647')).toBe(2147483647);
    for (const value of [undefined, '', '0', '-1', '1.5', '1abc', '1e2', '2147483648', ['1', '2']]) {
      expect(parseEventId(value)).toBeUndefined();
    }
  });
});
