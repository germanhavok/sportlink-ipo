import type { IAccountType } from '@/entities/account/model/access';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { withReturnTo } from '@/shared/lib/returnTo';

export type IRegistrationType = IAccountType;

export const REGISTRATION_TYPE_QUERY_PARAM = 'type';

/** Тип регистрации из query-параметра `?type=` или `null`, если он не указан или некорректен. */
export const parseRegistrationType = (value: string | string[] | undefined): IRegistrationType | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === 'user' || raw === 'organization' ? raw : null;
};

/** Строит ссылку регистрации с выбранным типом аккаунта и безопасным адресом возврата. */
export const getRegisterRoute = (type?: IRegistrationType, returnTo?: string): string =>
  withReturnTo(
    type ? `${ERoutesEnum.Register}?${REGISTRATION_TYPE_QUERY_PARAM}=${type}` : ERoutesEnum.Register,
    returnTo,
  );
