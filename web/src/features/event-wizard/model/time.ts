const ISO_DATE_TIME_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Момент времени из ISO-строки с часовым поясом (`2026-10-25T10:00:00+03:00`); иначе `null`. */
export const parseIsoDateTime = (value: string): number | null => {
  if (!ISO_DATE_TIME_WITH_ZONE.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
};

/**
 * ISO-строка в формате контракта (`YYYY-MM-DDTHH:mm:ss.sssZ`, секунды обязательны); `null`, если не разобрать.
 * Поле выбора времени может отдать значение без секунд (`…T10:00+03:00`) — сервер такое не примет.
 */
export const toContractIso = (value: string): string | null => {
  const time = parseIsoDateTime(value);
  return time === null ? null : new Date(time).toISOString();
};

/** Окончание по началу и длительности — ISO в UTC; `null`, если начало не разобрать. */
export const addMinutesToIso = (startsAt: string, minutes: number): string | null => {
  const start = parseIsoDateTime(startsAt);
  return start === null ? null : new Date(start + minutes * 60_000).toISOString();
};
