import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { mutationOptions, type MutationObserverOptions } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { components } from '../../schema/auth-service';

export type ICreateEventTeamBody = components['schemas']['CreateEventTeamDto'];
export type IUpdateEventTeamBody = components['schemas']['UpdateEventTeamDto'];

/** Создаёт команду вместе с подтверждённой записью капитана. */
export const postEventTeam = async (eventId: number, body: ICreateEventTeamBody) =>
  handleTanstackApiResponse(
    await authApiClient.POST('/api/v1/events/{id}/teams', { params: { path: { id: eventId } }, body }),
  );

/** Сохраняет название и список нужных ролей от имени капитана. */
export const patchEventTeam = async (eventId: number, teamId: number, body: IUpdateEventTeamBody) =>
  handleTanstackApiResponse(
    await authApiClient.PATCH('/api/v1/events/{id}/teams/{teamId}', {
      params: { path: { id: eventId, teamId } },
      body,
    }),
  );

export const getPostEventTeamMutationOptions = (
  eventId: number,
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof postEventTeam>>, Error, ICreateEventTeamBody>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.CreateEventTeam, eventId],
    mutationFn: (body: ICreateEventTeamBody) => postEventTeam(eventId, body),
    ...additionalOptions,
  });

export const getPatchEventTeamMutationOptions = (
  eventId: number,
  teamId: number,
  additionalOptions?: Omit<
    MutationObserverOptions<Awaited<ReturnType<typeof patchEventTeam>>, Error, IUpdateEventTeamBody>,
    'mutationKey' | 'mutationFn'
  >,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.UpdateEventTeam, eventId, teamId],
    mutationFn: (body: IUpdateEventTeamBody) => patchEventTeam(eventId, teamId, body),
    ...additionalOptions,
  });
