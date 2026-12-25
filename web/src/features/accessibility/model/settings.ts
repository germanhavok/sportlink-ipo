export interface IAccessibilitySettings {
  theme: 'default' | 'light' | 'dark' | 'beige';
  lineHeight: 'normal' | 'increased' | 'large';
  letterSpacing: 'normal' | 'increased' | 'large';
  images: 'show' | 'grayscale' | 'hidden';
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: IAccessibilitySettings = {
  theme: 'default',
  lineHeight: 'normal',
  letterSpacing: 'normal',
  images: 'show',
};

const allowedValues = {
  theme: ['default', 'light', 'dark', 'beige'],
  lineHeight: ['normal', 'increased', 'large'],
  letterSpacing: ['normal', 'increased', 'large'],
  images: ['show', 'grayscale', 'hidden'],
} satisfies Record<keyof IAccessibilitySettings, string[]>;

/** Проверяет JSON настроек из cookie или прежнего хранилища, заменяя неизвестные значения обычными. */
export const parseAccessibilitySettings = (value?: string): IAccessibilitySettings => {
  const settings = { ...DEFAULT_ACCESSIBILITY_SETTINGS };

  try {
    const stored: unknown = JSON.parse(decodeURIComponent(value ?? 'null'));
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return settings;

    for (const key of Object.keys(allowedValues) as (keyof IAccessibilitySettings)[]) {
      const value: unknown = Reflect.get(stored, key);
      if (typeof value === 'string' && allowedValues[key].includes(value)) {
        Object.assign(settings, { [key]: value });
      }
    }
  } catch {
    return settings;
  }

  return settings;
};

/** Применяет настройки ко всему документу, не меняя обычную светлую или тёмную тему сайта. */
export const applyAccessibilitySettings = (settings: IAccessibilitySettings): void => {
  const root = document.documentElement;
  root.setAttribute('data-a11y-theme', settings.theme);
  root.setAttribute('data-a11y-line-height', settings.lineHeight);
  root.setAttribute('data-a11y-letter-spacing', settings.letterSpacing);
  root.setAttribute('data-a11y-images', settings.images);
};
