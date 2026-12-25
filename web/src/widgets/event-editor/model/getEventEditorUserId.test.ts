import type { IMe } from '@/shared/api/auth/model/types';
import { describe, expect, it } from 'vitest';
import { getEventEditorUserId } from './getEventEditorUserId';

describe('getEventEditorUserId', () => {
  it('допускает участника', () => {
    expect(getEventEditorUserId({ id: 7, role: 'user', organization: null })).toBe(7);
  });

  it.each(['approved', 'pending', 'rejected'] as const)('проверяет статус организации: %s', (status) => {
    const organization = { status } as NonNullable<IMe['organization']>;
    expect(getEventEditorUserId({ id: 7, role: 'organization', organization })).toBe(
      status === 'approved' ? 7 : undefined,
    );
  });

  it('не допускает организацию без заявки и администратора', () => {
    expect(getEventEditorUserId({ id: 7, role: 'organization', organization: null })).toBeUndefined();
    expect(getEventEditorUserId({ id: 7, role: 'admin', organization: null })).toBeUndefined();
  });

  it('ждёт авторизации и загрузки аккаунта', () => {
    expect(getEventEditorUserId(null)).toBeUndefined();
    expect(getEventEditorUserId(undefined)).toBeUndefined();
  });
});
