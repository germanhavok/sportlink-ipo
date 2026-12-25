const HTTP_PROTOCOLS = new Set(['http:', 'https:']);
const URL_SCHEME_REGEX = /^[a-z][a-z\d+.-]*:/i;
const HOST_WITH_PORT_REGEX = /^[^/:]+:\d/;
const HTTP_URL_PREFIX_REGEX = /^https?:\/\//i;

/**
 * Приводит введённый адрес сайта к абсолютному URL: `example.ru` → `https://example.ru`.
 * Написание пользователя сохраняется (кириллический домен не превращается в punycode).
 * Возвращает `null`, если это не http(s)-адрес с доменом (например, `javascript:` или пустая строка).
 */
export const normalizeWebsiteUrl = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed === '' || /\s/.test(trimmed)) {
    return null;
  }

  const hasScheme = URL_SCHEME_REGEX.test(trimmed) && !HOST_WITH_PORT_REGEX.test(trimmed);
  if (hasScheme && !HTTP_URL_PREFIX_REGEX.test(trimmed)) {
    return null;
  }

  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(candidate);
    if (!HTTP_PROTOCOLS.has(url.protocol) || !url.hostname.includes('.') || url.hostname.endsWith('.')) {
      return null;
    }

    return candidate;
  } catch {
    return null;
  }
};

/**
 * Безопасная ссылка на внешний сайт для `href`: только http(s). Защищает от `javascript:`/`data:`-ссылок
 * в пользовательских данных.
 */
export const getSafeExternalUrl = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return HTTP_PROTOCOLS.has(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
};

/** Ссылка `tel:` из номера в свободном формате или `null`, если цифр слишком мало. */
export const getPhoneHref = (value: string | null | undefined): string | null => {
  if (!value) {
    return null;
  }

  const digits = value.replace(/\D/g, '');
  if (digits.length < 5) {
    return null;
  }

  return `tel:${value.trim().startsWith('+') ? '+' : ''}${digits}`;
};
