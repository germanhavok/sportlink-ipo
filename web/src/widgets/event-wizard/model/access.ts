import type { IMe, IUserRole } from '@/shared/api/auth/model/types';

/** Кто может открыть мастер создания. */
export type ICreateEventAccess =
  'loading' | 'guest' | 'admin' | 'organization-pending' | 'organization-rejected' | 'allowed';

/**
 * Решает, показывать мастер или объяснение. Админ мероприятия не создаёт.
 * Организация публикует только после допуска.
 */
export const getCreateEventAccess = (me: IMe | null | undefined, isPending: boolean): ICreateEventAccess => {
  if (isPending || me === undefined) {
    return 'loading';
  }
  if (me === null) {
    return 'guest';
  }
  if (me.role === 'admin') {
    return 'admin';
  }
  if (me.role === 'organization') {
    if (me.organization?.status === 'approved') {
      return 'allowed';
    }
    if (me.organization?.status === 'rejected') {
      return 'organization-rejected';
    }
    return 'organization-pending';
  }
  return 'allowed';
};

/** Пользователю блоки настроек свёрнуты, допущенной организации — раскрыты. */
export const areExtraBlocksExpanded = (role: IUserRole): boolean => role === 'organization';
