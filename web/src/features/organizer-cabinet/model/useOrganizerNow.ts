import { useEffect, useState } from 'react';

const TICK_MS = 60_000;

/** Текущее время с обновлением раз в минуту: кнопки «Изменить» и «Отменить» гаснут сами, когда мероприятие началось. */
export const useOrganizerNow = (): Date => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  return now;
};
