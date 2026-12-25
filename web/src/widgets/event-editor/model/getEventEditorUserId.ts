import type { IMe } from '@/shared/api/auth/model/types';

/** Возвращает ID аккаунта, которому доступен редактор; принадлежность мероприятия проверяет приватный API. */
export const getEventEditorUserId = (me: Pick<IMe, 'id' | 'role' | 'organization'> | null | undefined) =>
  me?.role === 'user' || (me?.role === 'organization' && me.organization?.status === 'approved') ? me.id : undefined;
