import { IYmaps3 } from '../model/types';

const YMAPS3_SCRIPT_URL = 'https://api-maps.yandex.ru/v3/';

let ymaps3Promise: Promise<IYmaps3> | null = null;

const waitUntilReady = async (ymaps3: IYmaps3 | undefined): Promise<IYmaps3> => {
  if (!ymaps3) {
    throw new Error('Скрипт Яндекс Карт загрузился, но не создал window.ymaps3');
  }
  await ymaps3.ready;
  return ymaps3;
};

const injectScript = (apiKey: string) =>
  new Promise<IYmaps3>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${YMAPS3_SCRIPT_URL}?${new URLSearchParams({ apikey: apiKey, lang: 'ru_RU' })}`;
    script.async = true;
    script.onload = () => {
      waitUntilReady(window.ymaps3).then(resolve, reject);
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Не удалось загрузить скрипт Яндекс Карт'));
    };
    document.head.append(script);
  });

/**
 * Загружает API Яндекс Карт v3 и ждёт `ymaps3.ready`. Скрипт подключается один раз на страницу:
 * повторные вызовы получают тот же промис. После ошибки загрузки промис сбрасывается,
 * и следующий вызов пробует подключить скрипт заново.
 *
 * @param apiKey ключ JavaScript API Яндекс Карт
 * @returns готовый к работе объект `ymaps3`
 * @throws если скрипт не загрузился или не инициализировал API
 */
export const loadYmaps = (apiKey: string): Promise<IYmaps3> => {
  if (window.ymaps3) {
    return waitUntilReady(window.ymaps3);
  }

  ymaps3Promise ??= injectScript(apiKey).catch((error: unknown) => {
    ymaps3Promise = null;
    throw error;
  });

  return ymaps3Promise;
};
