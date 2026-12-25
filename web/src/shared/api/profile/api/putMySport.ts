import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { MutationObserverOptions, mutationOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IUpsertSportInterest } from '../model/types';

export interface IPutMySportParams {
  sportId: number;
  /** Без полей — добавить вид спорта в интересы, не трогая уже сохранённые уровень и роли. */
  body?: IUpsertSportInterest;
}

/** Добавить вид спорта из справочника в интересы или изменить уровень и роли по нему. */
export const putMySport = async ({ sportId, body = {} }: IPutMySportParams) => {
  const response = await authApiClient.PUT('/api/v1/me/sports/{sportId}', {
    params: { path: { sportId } },
    body,
  });

  return handleTanstackApiResponse(response);
};

export const getPutMySportMutationOptions = (
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof putMySport>>, Error, Parameters<typeof putMySport>[0]>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.PutMySport],
    mutationFn: putMySport,
    ...additionalOptions,
  });
