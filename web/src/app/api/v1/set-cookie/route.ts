import { baseCookieOptions } from '@/shared/lib/baseCookieOptions';
import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { NextRequest, NextResponse } from 'next/server';

/**
 * Узкоспециализированный эндпоинт под сценарий первичного логина: refresh_token приходит в
 * JSON-теле от внешнего бэкенда (не через собственный Route Handler), поэтому браузер не может
 * применить его как httpOnly Set-Cookie сам — единственный способ поставить httpOnly-куку из
 * клиентского JS — попросить об этом сервер.
 */
export const POST = async (request: NextRequest) => {
  try {
    const { refreshToken } = await request.json();
    if (!refreshToken) {
      return NextResponse.json({ error: 'refreshToken is required' }, { status: 400 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set(ECookiesEnum.RefreshToken, refreshToken, { ...baseCookieOptions, httpOnly: true });
    return response;
  } catch (error) {
    console.error('Error setting refresh_token cookie:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
};
