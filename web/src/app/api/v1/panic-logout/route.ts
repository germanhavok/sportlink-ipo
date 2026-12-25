import { ECookiesEnum } from '@/shared/lib/constants/cookiesEnum';
import { NextResponse } from 'next/server';

/** Относительный Location: адрес сайта из env на стенде может указывать на localhost. */
export const GET = () => {
  const response = new NextResponse(null, { status: 307, headers: { Location: '/' } });
  response.cookies.delete(ECookiesEnum.AccessToken);
  response.cookies.delete(ECookiesEnum.RefreshToken);
  response.cookies.delete(ECookiesEnum.SessionID);
  return response;
};
