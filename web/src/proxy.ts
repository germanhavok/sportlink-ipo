import { jwtDecode } from 'jwt-decode';
import { NextRequest, NextResponse, ProxyConfig } from 'next/server';
import { baseCookieOptions } from './shared/lib/baseCookieOptions';
import { ECookiesEnum } from './shared/lib/constants/cookiesEnum';
import { encodeSHA256 } from './shared/lib/encoders';
import { env } from './shared/lib/env';
import { refreshTokenEndpoint } from './shared/model/auth/model/refreshTokenEndpoint';

const generateSessionToken = async (): Promise<string> => {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  const randomPart = Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return encodeSHA256(randomPart);
};

export const proxy = async (request: NextRequest) => {
  const response = NextResponse.next();
  if (!request.cookies.has(ECookiesEnum.SessionID)) {
    const sessionID = await generateSessionToken();
    response.cookies.set(ECookiesEnum.SessionID, sessionID, baseCookieOptions);
  }

  const accessToken = request.cookies.get(ECookiesEnum.AccessToken)?.value;
  const refreshToken = request.cookies.get(ECookiesEnum.RefreshToken)?.value;
  if (env.NEXT_PROACTIVE_SERVER_REFRESH_SECONDS_THRESHOLD && accessToken && refreshToken) {
    try {
      const accessTokenJwt = jwtDecode(accessToken);
      if (
        accessTokenJwt.exp !== undefined &&
        accessTokenJwt.exp - Date.now() / 1000 < env.NEXT_PROACTIVE_SERVER_REFRESH_SECONDS_THRESHOLD
      ) {
        const tokens = await refreshTokenEndpoint(request.cookies);
        if (tokens) {
          response.cookies.set(ECookiesEnum.AccessToken, tokens.accessToken, baseCookieOptions);
          response.cookies.set(ECookiesEnum.RefreshToken, tokens.refreshToken, {
            ...baseCookieOptions,
            httpOnly: true,
          });
        } else {
          const logoutResponse = NextResponse.redirect(new URL('/', request.url));
          const sessionID = await generateSessionToken();
          logoutResponse.cookies.set(ECookiesEnum.SessionID, sessionID, baseCookieOptions);
          logoutResponse.cookies.delete(ECookiesEnum.AccessToken);
          logoutResponse.cookies.delete(ECookiesEnum.RefreshToken);
          return logoutResponse;
        }
      }
    } catch {}
  }

  return response;
};

export const config: ProxyConfig = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
