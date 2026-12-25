import { createApiError } from '@/shared/api/errors';
import { describe, expect, it } from 'vitest';
import { isBannedJoinError } from './errors';

describe('isBannedJoinError', () => {
  it('распознаёт 403 «Организатор ограничил вашу запись»', () => {
    const error = createApiError(403, { statusCode: 403, message: 'Организатор ограничил вашу запись' });
    expect(isBannedJoinError(error)).toBe(true);
  });

  it('не считает баном другой 403', () => {
    expect(isBannedJoinError(createApiError(403, { statusCode: 403, message: 'Недостаточно прав' }))).toBe(false);
  });

  it('не считает баном другой статус с тем же текстом', () => {
    expect(isBannedJoinError(createApiError(409, { statusCode: 409, message: 'Организатор ограничил' }))).toBe(false);
  });

  it('не падает на посторонних значениях', () => {
    expect(isBannedJoinError(new Error('ограничил'))).toBe(false);
    expect(isBannedJoinError(null)).toBe(false);
    expect(isBannedJoinError(undefined)).toBe(false);
  });
});
