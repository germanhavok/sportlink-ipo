import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { refreshTokenEndpoint } from '@/shared/model/auth/model/refreshTokenEndpoint';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export const PUT = async (request: NextRequest) => {
  const tokens = await refreshTokenEndpoint(request.cookies);
  if (!tokens) {
    return new Response('Forbidden', { status: 403 });
  }

  const response = NextResponse.json(tokens);
  response.cookies.set(ECookiesEnum.AccessToken, tokens.accessToken, baseCookieOptions);
  response.cookies.set(ECookiesEnum.RefreshToken, tokens.refreshToken, { ...baseCookieOptions, httpOnly: true });
  return response;
};
