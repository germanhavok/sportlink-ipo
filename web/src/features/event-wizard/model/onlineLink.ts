import { EVENT_WIZARD_LIMITS as L } from './limits';

export type IOnlineLinkResult = { url: string } | { error: string };

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const HTTP_SCHEME = /^https?:\/\//i;
// Хост из подписанных меток с буквенной зоной: отсекает localhost, IP-адреса и одиночные слова.
const HOSTNAME = /^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z][a-z0-9-]{1,62}$/;

/** Площадки по хосту: публичная карточка показывает «Онлайн · Zoom», а сама ссылка остаётся приватной. */
const PLATFORMS: readonly (readonly [string, string])[] = [
  ['discord.gg', 'Discord'],
  ['discord.com', 'Discord'],
  ['zoom.us', 'Zoom'],
  ['zoom.com', 'Zoom'],
  ['t.me', 'Telegram'],
  ['telegram.me', 'Telegram'],
  ['telegram.org', 'Telegram'],
  ['meet.google.com', 'Google Meet'],
  ['teams.microsoft.com', 'Microsoft Teams'],
  ['teams.live.com', 'Microsoft Teams'],
  ['skype.com', 'Skype'],
  ['twitch.tv', 'Twitch'],
  ['youtube.com', 'YouTube'],
  ['youtu.be', 'YouTube'],
  ['vk.com', 'ВКонтакте'],
  ['vk.ru', 'ВКонтакте'],
  ['vkvideo.ru', 'VK Видео'],
  ['telemost.yandex.ru', 'Яндекс Телемост'],
  ['telemost.360.yandex.ru', 'Яндекс Телемост'],
];

/**
 * Ссылка из поля «Ссылка для участников» → нормализованный адрес или понятная ошибка.
 * Схему можно не писать (`discord.gg/abc` → `https://discord.gg/abc`). Принимаются только http и https,
 * без логина и пароля; хост — доменное имя (не `localhost` и не IP).
 */
export const parseOnlineLink = (raw: string): IOnlineLinkResult => {
  const value = raw.trim();
  if (value === '') {
    return { error: 'Вставьте ссылку на встречу' };
  }
  if (/\s/.test(value)) {
    return { error: 'В ссылке не должно быть пробелов' };
  }
  if (SCHEME.test(value) && !HTTP_SCHEME.test(value) && !/^[^/]+:\d+/.test(value)) {
    return { error: 'Ссылка должна начинаться с https://' };
  }

  let url: URL;
  try {
    url = new URL(HTTP_SCHEME.test(value) ? value : `https://${value}`);
  } catch {
    return { error: 'Это не похоже на ссылку. Пример: https://discord.gg/abc' };
  }
  if (url.username !== '' || url.password !== '') {
    return { error: 'Уберите логин и пароль из ссылки' };
  }
  if (!HOSTNAME.test(url.hostname)) {
    return { error: 'Это не похоже на ссылку. Пример: https://discord.gg/abc' };
  }

  const normalized = url.toString();
  if (normalized.length > L.onlineLinkMax) {
    return { error: `Ссылка — не длиннее ${L.onlineLinkMax} символов` };
  }
  return { url: normalized };
};

/** Название площадки по ссылке: известный сервис или хост без `www.`. */
export const getOnlinePlatformName = (url: string): string => {
  const { hostname } = new URL(url);
  const known = PLATFORMS.find(([host]) => hostname === host || hostname.endsWith(`.${host}`));
  if (known) {
    return known[1];
  }
  // Кириллические домены приходят в punycode (`xn--…`) — в публичной карточке это нечитаемо.
  return hostname.includes('xn--') ? 'Другая площадка' : hostname.replace(/^www\./, '').slice(0, L.onlinePlatformMax);
};

/** Приватный текст онлайн-встречи: ссылка первой строкой, затем то, что организатор добавил сам. */
export const composeOnlinePrivateInfo = (url: string, extra: string): string => {
  const text = extra.trim();
  return text === '' ? url : `${url}\n\n${text}`;
};
