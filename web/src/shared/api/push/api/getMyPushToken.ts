import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Возвращает пуш-токен FCM, привязанный к текущей сессии, или `null`. */
export const getMyPushToken = async () => {
  const response = await authApiClient.GET('/api/v1/me/push-token');
  return handleTanstackApiResponse(response);
};
