import type { ITokenPair } from '../../auth/model/types';
import { authApiClientNoAuth } from '../../client';
import { handleInternalApiResponse } from '../../handleResponse';

export interface IRefreshTokenProps {
  refreshToken: string;
}

export type IRefreshTokenResponse = ITokenPair;

export const REFRESH_TOKEN_ENDPOINT = '/api/v1/refresh_tokens_pair';

const REFRESH_REQUEST_TIMEOUT_MS = 10_000;

/** Обменивает refresh-токен (Bearer) на новую пару токенов: `GET /api/v1/refresh_tokens_pair`. */
export const refreshToken = async ({ refreshToken }: IRefreshTokenProps) => {
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), REFRESH_REQUEST_TIMEOUT_MS);

  try {
    const response = await authApiClientNoAuth.GET(REFRESH_TOKEN_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${refreshToken}`,
      },
      signal: abortController.signal,
    });

    return handleInternalApiResponse<IRefreshTokenResponse, unknown>(response);
  } finally {
    clearTimeout(timeoutId);
  }
};
