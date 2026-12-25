import { describe, expect, it } from 'vitest';
import { getPhoneHref, getSafeExternalUrl, normalizeWebsiteUrl } from './url';

describe('normalizeWebsiteUrl', () => {
  it('добавляет https:// к адресу без схемы', () => {
    expect(normalizeWebsiteUrl('example.ru')).toBe('https://example.ru');
    expect(normalizeWebsiteUrl('  vk.com/club123  ')).toBe('https://vk.com/club123');
    expect(normalizeWebsiteUrl('example.ru:8080/path')).toBe('https://example.ru:8080/path');
  });

  it('сохраняет http и https', () => {
    expect(normalizeWebsiteUrl('http://example.ru/page')).toBe('http://example.ru/page');
    expect(normalizeWebsiteUrl('HTTPS://Example.ru')).toBe('HTTPS://Example.ru');
  });

  it('понимает кириллические домены и сохраняет их написание', () => {
    expect(normalizeWebsiteUrl('спорт.рф')).toBe('https://спорт.рф');
  });

  it('отклоняет опасные и некорректные адреса', () => {
    expect(normalizeWebsiteUrl('')).toBeNull();
    expect(normalizeWebsiteUrl('   ')).toBeNull();
    expect(normalizeWebsiteUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeWebsiteUrl('ftp://example.ru')).toBeNull();
    expect(normalizeWebsiteUrl('http:example.ru')).toBeNull();
    expect(normalizeWebsiteUrl('mailto:club@mail.ru')).toBeNull();
    expect(normalizeWebsiteUrl('localhost')).toBeNull();
    expect(normalizeWebsiteUrl('example')).toBeNull();
    expect(normalizeWebsiteUrl('exa mple.ru')).toBeNull();
    expect(normalizeWebsiteUrl('example.')).toBeNull();
  });
});

describe('getSafeExternalUrl', () => {
  it('пропускает только http(s)', () => {
    expect(getSafeExternalUrl('https://example.ru')).toBe('https://example.ru/');
    expect(getSafeExternalUrl('http://example.ru/a?b=1')).toBe('http://example.ru/a?b=1');
    expect(getSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(getSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(getSafeExternalUrl('example.ru')).toBeNull();
    expect(getSafeExternalUrl(null)).toBeNull();
    expect(getSafeExternalUrl(undefined)).toBeNull();
  });
});

describe('getPhoneHref', () => {
  it('собирает tel: из номера в свободном формате', () => {
    expect(getPhoneHref('+7 (900) 123-45-67')).toBe('tel:+79001234567');
    expect(getPhoneHref('8 900 123 45 67')).toBe('tel:89001234567');
  });

  it('возвращает null для пустых и слишком коротких номеров', () => {
    expect(getPhoneHref('')).toBeNull();
    expect(getPhoneHref('12-3')).toBeNull();
    expect(getPhoneHref(null)).toBeNull();
  });
});
