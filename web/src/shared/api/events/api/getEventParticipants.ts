import { authApiClientNoAuth } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IPublicParticipant } from '../model/details';

/** Имена подтверждённых участников: публичные для всех зрителей. */
export const getEventParticipants = async (id: number, signal?: AbortSignal): Promise<IPublicParticipant[]> => {
  const data = handleTanstackApiResponse(
    await authApiClientNoAuth.GET('/api/v1/events/{id}/participants', { params: { path: { id } }, signal }),
  );
  return Array.isArray(data) ? data : [];
};
