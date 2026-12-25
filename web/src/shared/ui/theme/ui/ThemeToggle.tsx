'use client';

import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { HeaderHint } from '@/shared/ui/HeaderHint';
import { Moon, Sun } from '@gravity-ui/icons';
import { setCookie } from 'cookies-next';
import { useId, useSyncExternalStore } from 'react';

type ITheme = 'light' | 'dark';

interface IThemeToggleProps {
  initialTheme: ITheme;
}

const subscribeToTheme = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
};

const getTheme = (): ITheme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

/**
 * Переключает светлую и тёмную темы, сразу обновляя документ и сохраняя выбор
 * в cookie. Синхронизирует переключатели в шапке и мобильном меню; начальное значение приходит с сервера.
 */
export const ThemeToggle = ({ initialTheme }: IThemeToggleProps) => {
  const hintId = useId();
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, () => initialTheme);
  const isDarkTheme = theme === 'dark';
  const label = isDarkTheme ? 'Включить светлую тему' : 'Включить тёмную тему';
  const nextTheme: ITheme = isDarkTheme ? 'light' : 'dark';

  const handlePress = () => {
    document.documentElement.dataset.theme = nextTheme;
    setCookie(ECookiesEnum.Theme, nextTheme, baseCookieOptions);
  };

  return (
    <HeaderHint id={hintId} text={label}>
      <button
        type="button"
        className="sl-header-action sl-header-action--icon transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:outline-none"
        aria-label={label}
        aria-describedby={hintId}
        onClick={handlePress}
      >
        {isDarkTheme ? (
          <Sun width={20} height={20} aria-hidden="true" />
        ) : (
          <Moon width={20} height={20} aria-hidden="true" />
        )}
      </button>
    </HeaderHint>
  );
};
