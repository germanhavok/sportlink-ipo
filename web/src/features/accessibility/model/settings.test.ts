import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { getCookie, setCookie } from 'cookies-next/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_ACCESSIBILITY_SETTINGS, IAccessibilitySettings, parseAccessibilitySettings } from './settings';
import { readAccessibilitySettings } from './storage';
import { useAccessibilityStore } from './store';

vi.mock('cookies-next/client', () => ({ getCookie: vi.fn(), setCookie: vi.fn() }));

const legacyKey = 'sportlink:accessibility';
const selected: IAccessibilitySettings = {
  theme: 'beige',
  lineHeight: 'increased',
  letterSpacing: 'large',
  images: 'grayscale',
};

let cookies: Map<string, string>;
let stored: Map<string, string>;
let attributes: Map<string, string>;

beforeEach(() => {
  cookies = new Map();
  stored = new Map();
  attributes = new Map([['data-theme', 'dark']]);
  vi.mocked(getCookie)
    .mockReset()
    .mockImplementation((key) => cookies.get(key));
  vi.mocked(setCookie)
    .mockReset()
    .mockImplementation((key, value) => {
      cookies.set(key, String(value));
    });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
  });
  vi.stubGlobal('document', {
    documentElement: {
      setAttribute: (key: string, value: string) => attributes.set(key, value),
    },
  });
  useAccessibilityStore.setState({ settings: { ...DEFAULT_ACCESSIBILITY_SETTINGS } });
});

afterEach(() => vi.unstubAllGlobals());

describe('настройки доступности в cookies', () => {
  it('сохраняет изменение на год для всех страниц и восстанавливает все атрибуты html', () => {
    useAccessibilityStore.getState().update(selected);
    expect(setCookie).toHaveBeenCalledWith(ECookiesEnum.Accessibility, JSON.stringify(selected), baseCookieOptions);
    expect(stored.size).toBe(0);

    useAccessibilityStore.setState({ settings: { ...DEFAULT_ACCESSIBILITY_SETTINGS } });
    useAccessibilityStore.getState().restore();

    expect(useAccessibilityStore.getState().settings).toEqual(selected);
    expect(Object.fromEntries(attributes)).toEqual({
      'data-theme': 'dark',
      'data-a11y-theme': 'beige',
      'data-a11y-line-height': 'increased',
      'data-a11y-letter-spacing': 'large',
      'data-a11y-images': 'grayscale',
    });
    useAccessibilityStore.getState().update({ images: 'hidden' });
    expect(JSON.parse(cookies.get(ECookiesEnum.Accessibility)!)).toEqual({ ...selected, images: 'hidden' });
    expect(attributes.get('data-a11y-images')).toBe('hidden');
  });

  it('сбрасывает cookie и документ, не затрагивая другие настройки', () => {
    cookies.set('unrelated', 'keep');
    useAccessibilityStore.getState().update(selected);
    useAccessibilityStore.getState().reset();
    useAccessibilityStore.getState().restore();

    expect(useAccessibilityStore.getState().settings).toEqual(DEFAULT_ACCESSIBILITY_SETTINGS);
    expect(JSON.parse(cookies.get(ECookiesEnum.Accessibility)!)).toEqual(DEFAULT_ACCESSIBILITY_SETTINGS);
    expect(attributes.get('data-a11y-theme')).toBe('default');
    expect(cookies.get('unrelated')).toBe('keep');
  });

  it.each([undefined, '{broken', '%broken', 'null', '[]', '42', '"dark"'])(
    'безопасно разбирает отсутствующую или повреждённую cookie: %s',
    (value) => {
      if (value !== undefined) cookies.set(ECookiesEnum.Accessibility, value);
      useAccessibilityStore.getState().restore();
      expect(useAccessibilityStore.getState().settings).toEqual(DEFAULT_ACCESSIBILITY_SETTINGS);
      expect(attributes.get('data-a11y-theme')).toBe('default');
    },
  );

  it('разбирает URL-encoded cookie на сервере и проверяет каждое поле', () => {
    expect(parseAccessibilitySettings(encodeURIComponent(JSON.stringify(selected)))).toEqual(selected);
    expect(
      parseAccessibilitySettings(
        JSON.stringify({ theme: 'sepia', lineHeight: 'large', images: 'hidden', extra: true }),
      ),
    ).toEqual({ ...DEFAULT_ACCESSIBILITY_SETTINGS, lineHeight: 'large', images: 'hidden' });
  });

  it('однократно переносит прежний выбор, удаляя localStorage только после успешной записи cookie', () => {
    stored.set(legacyKey, JSON.stringify(selected));
    expect(readAccessibilitySettings()).toEqual(selected);
    expect(JSON.parse(cookies.get(ECookiesEnum.Accessibility)!)).toEqual(selected);
    expect(stored.has(legacyKey)).toBe(false);
    expect(readAccessibilitySettings()).toEqual(selected);
    expect(setCookie).toHaveBeenCalledTimes(1);
  });

  it('отдаёт приоритет cookie, включая сброс, перед прежним localStorage', () => {
    stored.set(legacyKey, JSON.stringify(selected));
    cookies.set(ECookiesEnum.Accessibility, JSON.stringify(DEFAULT_ACCESSIBILITY_SETTINGS));
    expect(readAccessibilitySettings()).toEqual(DEFAULT_ACCESSIBILITY_SETTINGS);
    expect(setCookie).not.toHaveBeenCalled();
  });

  it('сохраняет прежний выбор, если браузер молча отклоняет cookie', () => {
    stored.set(legacyKey, JSON.stringify(selected));
    vi.mocked(setCookie).mockImplementation(() => {});
    expect(readAccessibilitySettings()).toEqual(selected);
    expect(stored.has(legacyKey)).toBe(true);
  });

  it('применяет выбор и сброс, даже когда браузер запрещает cookies и localStorage', () => {
    vi.mocked(getCookie).mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.mocked(setCookie).mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
    });
    expect(() => useAccessibilityStore.getState().restore()).not.toThrow();
    expect(useAccessibilityStore.getState().settings).toEqual(DEFAULT_ACCESSIBILITY_SETTINGS);
    expect(() => useAccessibilityStore.getState().update(selected)).not.toThrow();
    expect(attributes.get('data-a11y-theme')).toBe('beige');
    expect(() => useAccessibilityStore.getState().reset()).not.toThrow();
    expect(attributes.get('data-a11y-theme')).toBe('default');
  });
});
