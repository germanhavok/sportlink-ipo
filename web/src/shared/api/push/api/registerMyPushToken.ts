import { authApiClient } from '../../client';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IRegisterPushToken } from '../model/types';

/** Привязывает пуш-токен FCM к текущей сессии (204); у прежней сессии этот токен отвязывается. */
export const registerMyPushToken = async (body: IRegisterPushToken): Promise<void> => {
  const response = await authApiClient.PUT('/api/v1/me/push-token', { body });
  handleTanstackApiResponse<void>(response);
};
