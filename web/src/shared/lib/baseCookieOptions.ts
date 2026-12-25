export const baseCookieOptions = {
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 60 * 60 * 24 * 365,
  path: '/',
} as const;
