import type { IUserRole } from '@/shared/api/auth/model/types';
import { jwtDecode } from 'jwt-decode';

const USER_ROLES: readonly IUserRole[] = ['user', 'organization', 'admin'];

interface IAccessTokenClaims {
  role?: unknown;
}

export const isUserRole = (value: unknown): value is IUserRole =>
  typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);

/** Роль аккаунта из claim `role` access-токена или `null`, если токен не читается или роль неизвестна. */
export const getAccessTokenRole = (accessToken: string): IUserRole | null => {
  try {
    const { role } = jwtDecode<IAccessTokenClaims>(accessToken);
    return isUserRole(role) ? role : null;
  } catch {
    return null;
  }
};
