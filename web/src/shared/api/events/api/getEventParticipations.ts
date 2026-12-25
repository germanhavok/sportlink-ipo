import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { components, operations } from '../../schema/auth-service';

/** Запись участника в виде, который видит организатор: имя, сообщение, ответ, причина решения. */
export type IOrganizerParticipation = components['schemas']['OrganizerParticipationDto'];

export type IParticipationStatus = components['schemas']['ParticipationStatus'];

export type IEventParticipationsPage = components['schemas']['ParticipationPageDto'];

export type IEventParticipationsQuery = NonNullable<operations['listEventParticipations']['parameters']['query']>;

/** Состав и заявки мероприятия (`GET /events/{id}/participations`); доступно автору, остальным — 403/404. */
export const getEventParticipations = async (
  eventId: number,
  query: IEventParticipationsQuery = {},
  signal?: AbortSignal,
): Promise<IEventParticipationsPage> =>
  handleTanstackApiResponse(
    await authApiClient.GET('/api/v1/events/{id}/participations', {
      params: { path: { id: eventId }, query },
      signal,
    }),
  );
