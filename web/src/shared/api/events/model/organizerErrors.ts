import {
  ApiError,
  DEFAULT_API_ERROR_MESSAGE,
  getApiErrorMessage,
  getApiErrorStatus,
  isErrorResponse,
} from '../../errors';

export type IOrganizerAction = 'load' | 'approve' | 'reject' | 'cancel' | 'edit' | 'remove' | 'ban' | 'unban';

const NOT_AUTHOR = 'Управлять мероприятием может только его организатор.';
const NOT_FOUND = 'Мероприятие или заявка не найдены. Возможно, их удалили.';
const STALE = 'Мероприятие изменилось в другом окне. Данные обновлены — проверьте и повторите действие.';

const CONFLICT_BY_ACTION: Record<IOrganizerAction, string> = {
  load: DEFAULT_API_ERROR_MESSAGE,
  approve: 'Заявку нельзя принять: свободных мест нет или она уже обработана.',
  reject: 'Заявка уже обработана.',
  cancel: 'Мероприятие уже отменено или снято, отменить его нельзя.',
  edit: 'Мероприятие уже нельзя изменить.',
  remove: 'Участника нельзя исключить: запись уже не активная.',
  ban: 'Участник уже заблокирован на этом мероприятии.',
  unban: 'Блокировка уже снята.',
};

/** Сообщение сервера, если оно осмысленное (в теле ответа), иначе `undefined`. */
const getServerMessage = (error: unknown): string | undefined => {
  if (error instanceof ApiError && isErrorResponse(error.body) && error.body.message.trim() !== '') {
    return error.body.message;
  }
  return undefined;
};

/**
 * Русское сообщение об ошибке действия организатора. 403/404/412 всегда заменяются понятным текстом,
 * 409 сохраняет уточнение сервера (например, «нет свободных мест»), остальное — общие помощники сайта.
 */
export const getOrganizerErrorMessage = (error: unknown, action: IOrganizerAction = 'load'): string => {
  switch (getApiErrorStatus(error)) {
    case 403:
      return NOT_AUTHOR;
    case 404:
      return NOT_FOUND;
    case 409:
      return getServerMessage(error) ?? CONFLICT_BY_ACTION[action];
    case 412:
      return STALE;
    default:
      return getApiErrorMessage(error);
  }
};
