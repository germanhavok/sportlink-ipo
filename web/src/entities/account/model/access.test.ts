import type { IMe } from '@/shared/api/auth/model/types';
import { describe, expect, it } from 'vitest';
import {
  getOrganizationCabinetAccess,
  getParticipantAccess,
  getPostLoginRedirect,
  getPostRegistrationRedirect,
} from './access';
import { getUserRoleLabel } from './roles';

const makeMe = (role: IMe['role']): IMe => ({
  id: 1,
  login: 'login',
  name: 'Имя',
  role,
  createdAt: '2026-10-01T00:00:00.000Z',
  organization: null,
});

describe('getOrganizationCabinetAccess', () => {
  it('пока аккаунт загружается — loading', () => {
    expect(getOrganizationCabinetAccess({ me: undefined, isLoading: true })).toBe('loading');
    expect(getOrganizationCabinetAccess({ me: undefined, isLoading: false })).toBe('loading');
  });

  it('гость — guest', () => {
    expect(getOrganizationCabinetAccess({ me: null, isLoading: false })).toBe('guest');
  });

  it('пускает только организацию', () => {
    expect(getOrganizationCabinetAccess({ me: makeMe('organization'), isLoading: false })).toBe('allowed');
    expect(getOrganizationCabinetAccess({ me: makeMe('user'), isLoading: false })).toBe('forbidden');
    expect(getOrganizationCabinetAccess({ me: makeMe('admin'), isLoading: false })).toBe('forbidden');
  });
});

describe('getPostLoginRedirect', () => {
  it('организацию ведёт в кабинет', () => {
    expect(getPostLoginRedirect('organization', '/')).toBe('/my-organization');
    expect(getPostLoginRedirect('organization', '/organizations/5')).toBe('/my-organization');
  });

  it('организацию, уже находящуюся в кабинете, никуда не переводит', () => {
    expect(getPostLoginRedirect('organization', '/my-organization')).toBeNull();
  });

  it('участника и администратора оставляет на текущей странице', () => {
    expect(getPostLoginRedirect('user', '/organizations')).toBeNull();
    expect(getPostLoginRedirect('admin', '/')).toBeNull();
    expect(getPostLoginRedirect(null, '/organizations/1')).toBeNull();
  });

  it('уводит не-организацию со страниц регистрации и кабинета на главную', () => {
    expect(getPostLoginRedirect('user', '/register')).toBe('/');
    expect(getPostLoginRedirect('user', '/my-organization')).toBe('/');
    expect(getPostLoginRedirect('admin', '/my-organization')).toBe('/');
  });

  it('не путает похожие пути', () => {
    expect(getPostLoginRedirect('user', '/registered-events')).toBeNull();
  });
});

describe('getParticipantAccess', () => {
  it('пускает только участника, гостя и чужие роли различает', () => {
    expect(getParticipantAccess({ me: undefined, isLoading: true })).toBe('loading');
    expect(getParticipantAccess({ me: null, isLoading: false })).toBe('guest');
    expect(getParticipantAccess({ me: makeMe('user'), isLoading: false })).toBe('allowed');
    expect(getParticipantAccess({ me: makeMe('organization'), isLoading: false })).toBe('forbidden');
    expect(getParticipantAccess({ me: makeMe('admin'), isLoading: false })).toBe('forbidden');
  });
});

describe('getPostRegistrationRedirect', () => {
  it('организация — в кабинет, участник — на знакомство', () => {
    expect(getPostRegistrationRedirect('organization')).toBe('/my-organization');
    expect(getPostRegistrationRedirect('user')).toBe('/welcome');
  });
});

describe('getUserRoleLabel', () => {
  it('подписывает роли по-русски', () => {
    expect(getUserRoleLabel('user')).toBe('Участник');
    expect(getUserRoleLabel('organization')).toBe('Организация');
    expect(getUserRoleLabel('admin')).toBe('Администратор');
  });
});
