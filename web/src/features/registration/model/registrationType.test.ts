import { describe, expect, it } from 'vitest';
import { getRegisterRoute, parseRegistrationType } from './registrationType';

describe('parseRegistrationType', () => {
  it('понимает user и organization', () => {
    expect(parseRegistrationType('user')).toBe('user');
    expect(parseRegistrationType('organization')).toBe('organization');
    expect(parseRegistrationType(['organization', 'user'])).toBe('organization');
  });

  it('не пускает другие значения, включая admin', () => {
    expect(parseRegistrationType('admin')).toBeNull();
    expect(parseRegistrationType('')).toBeNull();
    expect(parseRegistrationType(undefined)).toBeNull();
  });
});

describe('getRegisterRoute', () => {
  it('строит ссылку с типом и без', () => {
    expect(getRegisterRoute()).toBe('/register');
    expect(getRegisterRoute('organization')).toBe('/register?type=organization');
  });
});
