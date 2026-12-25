export const RETURN_TO_QUERY_PARAM = 'returnTo';
export const FIRST_VISIT_RETURN_PATH = '/?firstVisit=resume#first-visit';

const hasUnsafeCharacters = (value: string) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return character === '\\' || code < 0x20 || code === 0x7f;
  });

/** Принимает только локальный путь возврата и отбрасывает адреса другого сайта. */
export const parseReturnToPath = (value: string | string[] | null | undefined): string | undefined => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw?.startsWith('/') || raw.startsWith('//') || hasUnsafeCharacters(raw)) {
    return undefined;
  }

  try {
    const base = 'https://return.invalid';
    const url = new URL(raw, base);
    const decodedPath = decodeURIComponent(url.pathname);
    if (
      url.origin !== base ||
      url.pathname.startsWith('//') ||
      decodedPath.startsWith('//') ||
      hasUnsafeCharacters(decodedPath)
    ) {
      return undefined;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return undefined;
  }
};

/** Добавляет проверенный адрес возврата к внутреннему маршруту, сохраняя его query-параметры. */
export const withReturnTo = (route: string, returnTo?: string | null): string => {
  const safeReturnTo = parseReturnToPath(returnTo);
  if (!safeReturnTo) {
    return route;
  }
  const url = new URL(route, 'https://return.invalid');
  url.searchParams.set(RETURN_TO_QUERY_PARAM, safeReturnTo);
  return `${url.pathname}${url.search}${url.hash}`;
};
