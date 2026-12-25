import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;

const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, MINUTE);
  return () => window.clearInterval(timer);
};
const getClientMinute = (): number | null => Math.floor(Date.now() / MINUTE) * MINUTE;
const getServerMinute = (): number | null => null;

/**
 * Текущая минута для подписей «сегодня в 14:20» и «вчера в …». Время клиента нельзя брать при рендере:
 * на сервере оно другое, поэтому серверный снимок пуст, а подписи обновляются раз в минуту.
 */
export const useNowMs = (): number | null => useSyncExternalStore(subscribe, getClientMinute, getServerMinute);
