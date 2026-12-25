import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';

/**
 * Состояние «Пригласить» у одного кандидата. `sent` и `conflict` окончательные: повторное приглашение
 * сервер отклонит (409), поэтому кнопка больше не нажимается.
 */
export type IInvitationState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'sent' }
  | { status: 'conflict'; message: string }
  | { status: 'error'; message: string };

export interface IInvitationButtonView {
  label: string;
  isDisabled: boolean;
  isPending: boolean;
  /** Итог действия текстом рядом с кнопкой; `null` — пока нечего сообщать. */
  statusText: string | null;
  tone: 'success' | 'neutral' | 'error' | null;
}

export const INVITATION_IDLE: IInvitationState = { status: 'idle' };

/** 409 — человек уже приглашён, уже записан, заблокирован или запись закрыта: текст сервера объясняет, что именно. */
export const getInvitationErrorState = (error: unknown): IInvitationState => {
  const message = getApiErrorMessage(error);
  return getApiErrorStatus(error) === 409 ? { status: 'conflict', message } : { status: 'error', message };
};

export const getInvitationButtonView = (state: IInvitationState): IInvitationButtonView => {
  switch (state.status) {
    case 'idle':
      return { label: 'Пригласить', isDisabled: false, isPending: false, statusText: null, tone: null };
    case 'pending':
      return { label: 'Отправляем…', isDisabled: true, isPending: true, statusText: null, tone: null };
    case 'sent':
      return {
        label: 'Приглашение отправлено',
        isDisabled: true,
        isPending: false,
        statusText: 'Человек получит уведомление со ссылкой и сразу будет записан, если согласится.',
        tone: 'success',
      };
    case 'conflict':
      return { label: 'Пригласить', isDisabled: true, isPending: false, statusText: state.message, tone: 'neutral' };
    case 'error':
      return {
        label: 'Попробовать ещё раз',
        isDisabled: false,
        isPending: false,
        statusText: state.message,
        tone: 'error',
      };
  }
};
