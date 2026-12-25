export type IPageToken = number | 'ellipsis-start' | 'ellipsis-end';

/** Номера страниц для пагинации: первая, последняя и `siblings` соседей текущей, между ними — многоточия. */
export const getPageTokens = (page: number, pageCount: number, siblings = 1): IPageToken[] => {
  const windowSize = siblings * 2 + 5;
  if (pageCount <= windowSize) return Array.from({ length: pageCount }, (_, index) => index + 1);

  const from = Math.max(2, Math.min(page - siblings, pageCount - siblings * 2 - 2));
  const to = Math.min(pageCount - 1, Math.max(page + siblings, siblings * 2 + 3));
  const tokens: IPageToken[] = [1];
  if (from > 2) tokens.push('ellipsis-start');
  for (let value = from; value <= to; value += 1) tokens.push(value);
  if (to < pageCount - 1) tokens.push('ellipsis-end');
  tokens.push(pageCount);
  return tokens;
};
