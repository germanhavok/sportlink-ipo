'use client';

import { formatDateTime, getBrowserTimeZone } from '@/shared/lib/event-time';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getServerTimeZone = () => undefined;

/** Возвращает пояс браузера после гидратации, чтобы сервер не подменял его собственным. */
export const useBrowserTimeZone = () => useSyncExternalStore(subscribe, getBrowserTimeZone, getServerTimeZone);

export interface IEventTimeProps {
  startsAt: string;
  locationType?: string | null;
  className?: string;
  mode?: 'event' | 'date';
}

/** Показывает время мероприятия в часовом поясе браузера после гидратации. */
export const EventTime = ({ startsAt, locationType, className, mode = 'event' }: IEventTimeProps) => {
  const timeZone = useBrowserTimeZone();
  return (
    <time dateTime={startsAt} className={className}>
      {timeZone ? (
        formatDateTime(startsAt, { timeZone, mode, locationType })
      ) : (
        <>
          {/* span, а не Skeleton: время стоит внутри абзацев, а div там невалиден и ломает гидратацию */}
          <span
            aria-hidden="true"
            className="skeleton skeleton--shimmer inline-block h-[1em] w-32 max-w-full rounded-(--sl-radius-control) align-text-bottom"
          />
          <span className="sr-only" role="status">
            Уточняем время…
          </span>
        </>
      )}
    </time>
  );
};
