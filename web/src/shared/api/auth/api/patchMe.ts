import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IUpdateMeRequest } from '../model/types';

/** Частичное изменение своего аккаунта: имя и логин. Возвращает обновлённый аккаунт. */
export const patchMe = async (body: IUpdateMeRequest) => {
  const response = await authApiClient.PATCH('/api/v1/me', { body });

  return handleTanstackApiResponse(response);
};

export const getPatchMeMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof patchMe>>, Error, Parameters<typeof patchMe>[0]>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PatchMe],
    mutationFn: patchMe,
    ...additionalOptions,
  });
