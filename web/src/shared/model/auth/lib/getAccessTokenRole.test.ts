import { describe, expect, it } from 'vitest';
import { getAccessTokenRole, isUserRole } from './getAccessTokenRole';

const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

const makeToken = (payload: object) => `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}.signature`;

describe('getAccessTokenRole', () => {
  it('читает роль из claim role', () => {
    expect(getAccessTokenRole(makeToken({ sub: '1', role: 'organization', typ: 'access' }))).toBe('organization');
    expect(getAccessTokenRole(makeToken({ sub: '1', role: 'user' }))).toBe('user');
    expect(getAccessTokenRole(makeToken({ sub: '1', role: 'admin' }))).toBe('admin');
  });

  it('возвращает null для неизвестной роли или её отсутствия', () => {
    expect(getAccessTokenRole(makeToken({ sub: '1', role: 'superuser' }))).toBeNull();
    expect(getAccessTokenRole(makeToken({ sub: '1' }))).toBeNull();
  });

  it('возвращает null для нечитаемого токена', () => {
    expect(getAccessTokenRole('not-a-jwt')).toBeNull();
    expect(getAccessTokenRole('')).toBeNull();
  });
});

describe('isUserRole', () => {
  it('проверяет допустимые роли', () => {
    expect(isUserRole('user')).toBe(true);
    expect(isUserRole('USER')).toBe(false);
    expect(isUserRole(1)).toBe(false);
  });
});
