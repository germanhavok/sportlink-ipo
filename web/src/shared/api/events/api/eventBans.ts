import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient, queryOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { shouldRetryRequest } from '../../errors';
import { handleTanstackApiResponse } from '../../handleResponse';
import { invalidateOrganizerEvent } from './invalidateOrganizerEvent';

/** Блокировка записи на мероприятии: имя участника и необязательная причина. */
export type IEventBan = import('../../schema/auth-service').components['schemas']['EventBanDto'];

export interface IBanEventUserVariables {
  eventId: number;
  userId: number;
  /** Необязательная причина до 500 символов; пустая не отправляется. */
  reason?: string;
}

/**
 * Блокирует участнику запись на мероприятие (`PUT /events/{id}/bans/{userId}`).
 * Активная запись исключается автоматически, участник получает уведомление с причиной.
 */
export const putBanEventUser = async ({ eventId, userId, reason }: IBanEventUserVariables): Promise<IEventBan> =>
  handleTanstackApiResponse(
    await authApiClient.PUT('/api/v1/events/{id}/bans/{userId}', {
      params: { path: { id: eventId, userId } },
      body: { reason: reason?.trim() || undefined },
    }),
  );

type IBanOptions = Omit<
  MutationObserverOptions<IEventBan, Error, IBanEventUserVariables>,
  'mutationKey' | 'mutationFn'
>;

export const getPutBanEventUserMutationOptions = (queryClient: QueryClient, additionalOptions?: IBanOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.BanEventUser],
    mutationFn: putBanEventUser,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateOrganizerEvent(queryClient, args[2].eventId);
      await queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventBans, args[2].eventId] });
      return additionalOptions?.onSettled?.(...args);
    },
  });

export interface IUnbanEventUserVariables {
  eventId: number;
  userId: number;
}

/**
 * Снимает блокировку (`DELETE /events/{id}/bans/{userId}`): участник сможет записаться заново.
 * Исключённая блокировкой запись не возвращается.
 */
export const deleteUnbanEventUser = async ({ eventId, userId }: IUnbanEventUserVariables): Promise<void> => {
  const response = await authApiClient.DELETE('/api/v1/events/{id}/bans/{userId}', {
    params: { path: { id: eventId, userId } },
  });
  if (!response.response.ok) handleTanstackApiResponse(response);
};

type IUnbanOptions = Omit<MutationObserverOptions<void, Error, IUnbanEventUserVariables>, 'mutationKey' | 'mutationFn'>;

export const getDeleteUnbanEventUserMutationOptions = (queryClient: QueryClient, additionalOptions?: IUnbanOptions) =>
  mutationOptions({
    mutationKey: [EMutationEnum.UnbanEventUser],
    mutationFn: deleteUnbanEventUser,
    ...additionalOptions,
    onSettled: async (...args) => {
      await invalidateOrganizerEvent(queryClient, args[2].eventId);
      await queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetEventBans, args[2].eventId] });
      return additionalOptions?.onSettled?.(...args);
    },
  });

/** Заблокированные на мероприятии (`GET /events/{id}/bans`); доступно автору. */
export const getEventBans = async (eventId: number, signal?: AbortSignal): Promise<IEventBan[]> =>
  handleTanstackApiResponse(
    await authApiClient.GET('/api/v1/events/{id}/bans', { params: { path: { id: eventId } }, signal }),
  );

export const getEventBansQueryOptions = (eventId: number, userId: number | null) =>
  queryOptions({
    queryKey: [EQueryEnum.GetEventBans, eventId, userId],
    queryFn: ({ signal }) => getEventBans(eventId, signal),
    enabled: userId !== null,
    retry: shouldRetryRequest,
  });
