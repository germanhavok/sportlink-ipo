import { ApiError, getApiErrorMessage, getApiErrorStatus, isErrorResponse } from '../../errors';

export type IInviteAction = 'create' | 'revoke' | 'accept' | 'load';

const FALLBACKS: Record<IInviteAction, Partial<Record<number, string>>> = {
  create: {
    400: 'Проверьте поля: срок не может быть позже окончания мероприятия, число использований — от 1 до 100.',
    401: 'Войдите в аккаунт, чтобы создать ссылку.',
    403: 'Создавать ссылки может только автор мероприятия.',
    404: 'Мероприятие не найдено.',
    409: 'Ссылку сейчас нельзя создать: проверьте статус мероприятия.',
  },
  revoke: {
    401: 'Войдите в аккаунт, чтобы отозвать ссылку.',
    403: 'Отзывать ссылки может только автор мероприятия.',
    404: 'Ссылка уже удалена или не найдена.',
    409: 'Ссылка уже недоступна.',
  },
  accept: {
    400: 'Не удалось принять приглашение. Обновите страницу и попробуйте ещё раз.',
    401: 'Войдите в аккаунт, чтобы принять приглашение.',
    403: 'Принять приглашение может только участник.',
    404: 'Ссылка не найдена. Попросите организатора прислать новую.',
    409: 'Приглашение больше не действует. Попросите организатора прислать новую ссылку.',
  },
  load: {
    403: 'У вашего аккаунта нет доступа к ссылкам этого мероприятия.',
    404: 'Мероприятие не найдено.',
  },
};

/**
 * Сообщение для пользователя. Если сервер прислал текст («Ссылка истекла», «Ссылка уже использована»,
 * «Организатор ограничил вашу запись», «Мест нет»), показываем его; иначе — подсказка по статусу и действию.
 */
export const getInviteErrorMessage = (error: unknown, action: IInviteAction): string => {
  const status = getApiErrorStatus(error);
  const fromServer = error instanceof ApiError && isErrorResponse(error.body) && error.body.message.trim() !== '';
  if (fromServer && status !== 400) {
    return getApiErrorMessage(error);
  }
  const fallback = status === undefined ? undefined : FALLBACKS[action][status];
  return fallback ?? getApiErrorMessage(error);
};
