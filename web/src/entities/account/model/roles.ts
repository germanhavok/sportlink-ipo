import type { IUserRole } from '@/shared/api/auth/model/types';

const USER_ROLE_LABELS: Record<IUserRole, string> = {
  user: 'Участник',
  organization: 'Организация',
  admin: 'Администратор',
};

/** Подпись роли аккаунта для интерфейса. */
export const getUserRoleLabel = (role: IUserRole): string => USER_ROLE_LABELS[role];
