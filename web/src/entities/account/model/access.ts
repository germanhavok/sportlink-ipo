import type { IMe, IUserRole } from '@/shared/api/auth/model/types';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';

export type IAccountType = Extract<IUserRole, 'user' | 'organization'>;

export type IAccountAccess = 'loading' | 'guest' | 'forbidden' | 'allowed';

export interface IGetAccountAccessParams {
  me: IMe | null | undefined;
  isLoading: boolean;
}

/** Доступ к разделу только для одной роли: пока аккаунт грузится — `loading`, гость — `guest`. */
export const getRoleAccess = ({ me, isLoading }: IGetAccountAccessParams, role: IUserRole): IAccountAccess => {
  if (isLoading || me === undefined) {
    return 'loading';
  }

  if (me === null) {
    return 'guest';
  }

  return me.role === role ? 'allowed' : 'forbidden';
};

/** Доступ к кабинету организации: только для аккаунта с ролью `organization`. */
export const getOrganizationCabinetAccess = (params: IGetAccountAccessParams): IAccountAccess =>
  getRoleAccess(params, 'organization');

/** Доступ к знакомству и «Моему профилю»: только для участника (роль `user`). */
export const getParticipantAccess = (params: IGetAccountAccessParams): IAccountAccess => getRoleAccess(params, 'user');

/** Страницы, на которых после входа не-организации делать нечего. */
const PAGES_TO_LEAVE_AFTER_LOGIN: readonly string[] = [ERoutesEnum.Register, ERoutesEnum.MyOrganization];

const isSameOrNestedPath = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/**
 * Куда перейти после входа: организация — в свой кабинет; участник и администратор остаются на текущей
 * странице, если только это не регистрация или кабинет организации (тогда — на главную).
 * `null` — переход не нужен.
 */
export const getPostLoginRedirect = (role: IUserRole | null, currentPath: string): string | null => {
  if (role === 'organization') {
    return isSameOrNestedPath(currentPath, ERoutesEnum.MyOrganization) ? null : ERoutesEnum.MyOrganization;
  }

  const shouldLeave = PAGES_TO_LEAVE_AFTER_LOGIN.some((page) => isSameOrNestedPath(currentPath, page));
  return shouldLeave ? ERoutesEnum.Home : null;
};

/**
 * Куда перейти после регистрации: организация — в кабинет (там виден статус заявки),
 * участник — на знакомство (три вопроса для подбора встреч, можно пропустить).
 */
export const getPostRegistrationRedirect = (accountType: IAccountType): string =>
  accountType === 'organization' ? ERoutesEnum.MyOrganization : ERoutesEnum.Welcome;
