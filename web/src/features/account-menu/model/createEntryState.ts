import type { IMe } from '@/shared/api/auth/model/types';

export const CREATE_ENTRY_PENDING_REASON =
  'Создать встречу можно после одобрения организации. Статус заявки смотрите в кабинете.';

export const CREATE_ENTRY_REJECTED_REASON =
  'Заявка отклонена. Исправьте данные в кабинете и дождитесь одобрения — тогда можно создать встречу.';

export type ICreateEntryState =
  { status: 'hidden' } | { status: 'login' } | { status: 'disabled'; reason: string } | { status: 'enabled' };

/**
 * Решает, можно ли открыть мастер создания встречи: спрятать кнопку, попросить войти,
 * заблокировать с объяснением или пустить. Загрузку аккаунта не учитывает: гость — это `null`.
 */
export const getCreateEntryState = (me: IMe | null): ICreateEntryState => {
  if (me === null) {
    return { status: 'login' };
  }

  if (me.role === 'admin') {
    return { status: 'hidden' };
  }

  if (me.role === 'user') {
    return { status: 'enabled' };
  }

  if (me.organization?.status === 'approved') {
    return { status: 'enabled' };
  }

  if (me.organization?.status === 'rejected') {
    return { status: 'disabled', reason: CREATE_ENTRY_REJECTED_REASON };
  }

  return { status: 'disabled', reason: CREATE_ENTRY_PENDING_REASON };
};
