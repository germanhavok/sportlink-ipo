import { getPostRegistrationRedirect, IAccountType } from '@/entities/account/model/access';
import type { ITokenPair } from '@/shared/api/auth/model/types';
import { FIRST_VISIT_RETURN_PATH, parseReturnToPath, withReturnTo } from '@/shared/lib/returnTo';
import { persistTokenPair } from '@/shared/model/auth';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { useQueryClient } from '@tanstack/react-query';

export const AUTO_LOGIN_FAILED_MESSAGE =
  'Аккаунт создан, но войти автоматически не получилось. Нажмите «Войти» и введите логин и пароль.';

/**
 * Сохраняет сессию и обновляет кеш после регистрации. Участнику передаёт адрес возврата
 * на страницу знакомства, организацию направляет в её кабинет.
 */
export const useCompleteRegistration = (accountType: IAccountType, onRegistered?: () => void, returnTo?: string) => {
  const queryClient = useQueryClient();
  const router = useTransitionRouter();

  return async (tokens: ITokenPair) => {
    await persistTokenPair(tokens);
    // До перезапроса /me: иначе страница регистрации успеет показать «вы уже вошли»
    onRegistered?.();
    await queryClient.invalidateQueries();
    const redirectTo = getPostRegistrationRedirect(accountType);
    const safeReturnTo = parseReturnToPath(returnTo);
    router.push(
      accountType === 'user'
        ? safeReturnTo === FIRST_VISIT_RETURN_PATH
          ? safeReturnTo
          : withReturnTo(redirectTo, safeReturnTo)
        : redirectTo,
    );
  };
};
