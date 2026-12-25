import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Убрать вид спорта из интересов вместе с уровнем и ролями; если его там нет — ничего не меняется. */
export const deleteMySport = async (sportId: number) => {
  const response = await authApiClient.DELETE('/api/v1/me/sports/{sportId}', {
    params: { path: { sportId } },
  });

  return handleTanstackApiResponse(response);
};

export const getDeleteMySportMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof deleteMySport>>, Error, Parameters<typeof deleteMySport>[0]>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.DeleteMySport],
    mutationFn: deleteMySport,
    ...additionalOptions,
  });
