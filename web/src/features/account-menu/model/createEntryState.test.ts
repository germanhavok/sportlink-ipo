import type { IMe } from '@/shared/api/auth/model/types';
import type { IOrganizationStatus } from '@/shared/api/organizations/model/types';
import { describe, expect, it } from 'vitest';
import { CREATE_ENTRY_PENDING_REASON, CREATE_ENTRY_REJECTED_REASON, getCreateEntryState } from './createEntryState';

const organization = (status: IOrganizationStatus): NonNullable<IMe['organization']> => ({
  id: 10,
  name: 'Клуб',
  description: '',
  sports: [],
  city: null,
  contactEmail: null,
  contactPhone: null,
  website: null,
  status,
  rejectionReason: status === 'rejected' ? 'Нет контактов' : null,
  reviewedAt: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
});

const makeMe = (role: IMe['role'], org: IMe['organization'] = null): IMe => ({
  id: 1,
  login: 'login',
  name: 'Имя',
  role,
  createdAt: '2026-10-01T00:00:00.000Z',
  organization: org,
});

describe('getCreateEntryState', () => {
  it('гостя просит войти', () => {
    expect(getCreateEntryState(null)).toEqual({ status: 'login' });
  });

  it('участника пускает в мастер', () => {
    expect(getCreateEntryState(makeMe('user'))).toEqual({ status: 'enabled' });
  });

  it('одобренную организацию пускает в мастер', () => {
    expect(getCreateEntryState(makeMe('organization', organization('approved')))).toEqual({ status: 'enabled' });
  });

  it('организацию на рассмотрении блокирует с объяснением', () => {
    expect(getCreateEntryState(makeMe('organization', organization('pending')))).toEqual({
      status: 'disabled',
      reason: CREATE_ENTRY_PENDING_REASON,
    });
  });

  it('отклонённую организацию блокирует и говорит, что делать дальше', () => {
    expect(getCreateEntryState(makeMe('organization', organization('rejected')))).toEqual({
      status: 'disabled',
      reason: CREATE_ENTRY_REJECTED_REASON,
    });
  });

  it('организацию без профиля не пускает, пока нет одобрения', () => {
    expect(getCreateEntryState(makeMe('organization', null))).toEqual({
      status: 'disabled',
      reason: CREATE_ENTRY_PENDING_REASON,
    });
  });

  it('администратору кнопку не показывает', () => {
    expect(getCreateEntryState(makeMe('admin'))).toEqual({ status: 'hidden' });
  });
});
