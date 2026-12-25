import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IMyParticipationsQuery } from '../model/types';

/** «Мои записи»: в том числе отменённые, отклонённые и снятые модератором — с причинами. */
export const getMyParticipations = async (query: IMyParticipationsQuery, signal?: AbortSignal) =>
  handleTanstackApiResponse(await authApiClient.GET('/api/v1/me/participations', { params: { query }, signal }));

/** Выдача приватная: идентификатор аккаунта в ключе не даёт показать данные одного пользователя другому. */
export const getMyParticipationsQueryOptions = (query: IMyParticipationsQuery, userId: number | undefined) =>
  queryOptions({
    queryKey: [EQueryEnum.GetMyParticipations, userId ?? null, query],
    queryFn: ({ signal }) => getMyParticipations(query, signal),
    enabled: userId !== undefined,
    retry: shouldRetryRequest,
  });
