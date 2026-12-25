import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { getCookie, setCookie } from 'cookies-next/client';
import { IAccessibilitySettings, parseAccessibilitySettings } from './settings';

const LEGACY_STORAGE_KEY = 'sportlink:accessibility';

/** Сохраняет выбор на год для всех страниц; возвращает false, если браузер не принял cookie. */
export const saveAccessibilitySettings = (settings: IAccessibilitySettings): boolean => {
  try {
    const value = JSON.stringify(settings);
    setCookie(ECookiesEnum.Accessibility, value, baseCookieOptions);
    return getCookie(ECookiesEnum.Accessibility) === value;
  } catch {
    return false;
  }
};

/** Читает cookie, а при её отсутствии переносит прежний выбор из localStorage без потери данных при запрете cookies. */
export const readAccessibilitySettings = (): IAccessibilitySettings => {
  try {
    const cookie = getCookie(ECookiesEnum.Accessibility);
    if (cookie !== undefined) return parseAccessibilitySettings(cookie);

    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    const settings = parseAccessibilitySettings(legacy ?? undefined);
    if (legacy !== null && saveAccessibilitySettings(settings)) {
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        return settings;
      }
    }
    return settings;
  } catch {
    return parseAccessibilitySettings();
  }
};
