import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClientNoAuth } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { ILoginRequest, ITokenPair } from '../model/types';

export type IPostLoginRequest = ILoginRequest;

export type IPostLoginResponse = ITokenPair;

/**
 * Вход по логину и паролю. Публичный клиент: неверный пароль (401) не должен запускать рефреш токенов
 * и аварийный выход из `authMiddleware`.
 */
export const postLogin = async (body: IPostLoginRequest) => {
  const response = await authApiClientNoAuth.POST('/api/v1/login', { body });

  return handleTanstackApiResponse(response);
};

export const getPostLoginMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postLogin>>, Error, Parameters<typeof postLogin>[0]>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PostLogin],
    mutationFn: postLogin,
    ...additionalOptions,
  });
