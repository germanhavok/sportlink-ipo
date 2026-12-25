/** Разбирает единственный положительный int4-идентификатор из параметра маршрута. */
export const parseEventId = (value: string | string[] | undefined): number | undefined => {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id <= 2147483647 ? id : undefined;
};
