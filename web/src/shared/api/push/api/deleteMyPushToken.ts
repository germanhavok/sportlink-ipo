import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';

/** Отключает пуши для текущей сессии (204). */
export const deleteMyPushToken = async (): Promise<void> => {
  const response = await authApiClient.DELETE('/api/v1/me/push-token');
  handleTanstackApiResponse<void>(response);
};
