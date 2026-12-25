'use client';

import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { formatDateTime } from '@/shared/lib/event-time';
import { EventTime, useBrowserTimeZone } from '@/shared/ui/EventTime';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useState } from 'react';
import type { IProfileScheduleItem, IProfileScheduleMode } from '../model/schedule';
import { useProfileSchedule } from '../model/useProfileSchedule';

/** Группирует встречи по дням в поясе браузера и показывает порциями по десять, сохраняя порядок времени и список при ошибках обновления. */
export const ProfileScheduleList = ({ mode }: { mode: IProfileScheduleMode }) => {
  const schedule = useProfileSchedule(mode);
  const browserTimeZone = useBrowserTimeZone();
  const [visibleCount, setVisibleCount] = useState(10);
  const isParticipating = mode === 'participating';
  const groups = new Map<string, { label: string; items: IProfileScheduleItem[] }>();

  if (browserTimeZone) {
    for (const item of schedule.items.slice(0, visibleCount)) {
      const timeZone = browserTimeZone;
      const day = formatDateTime(item.startsAt, { timeZone, mode: 'input' }).slice(0, 10);
      const group = groups.get(day);
      if (group) group.items.push(item);
      else {
        groups.set(day, {
          label: formatDateTime(item.startsAt, {
            timeZone,
            options: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
          }),
          items: [item],
        });
      }
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <p className="text-sm text-zinc-600">Даты сгруппированы по вашему часовому поясу.</p>
      {(schedule.isPending && schedule.items.length === 0) || !browserTimeZone ? (
        <div role="status" aria-label="Загружаем расписание" className="flex min-w-0 flex-col gap-3">
          <span className="sr-only">Загружаем расписание…</span>
          <div aria-hidden="true" className="flex flex-col gap-3">
            {/* Заголовок дня и три встречи: название, время, место и статус */}
            <Skeleton className="h-6 w-56 max-w-full rounded-lg" />
            <Skeleton count={3} className="h-36 w-full rounded-xl" containerClassName="gap-3" />
          </div>
        </div>
      ) : null}

      {schedule.isError && (
        <div role="status" className="flex flex-col items-start gap-3">
          <p>
            {schedule.items.length
              ? 'Не удалось обновить расписание. Показываем ранее загруженные встречи.'
              : 'Не удалось загрузить расписание.'}
          </p>
          <button
            type="button"
            className={secondaryButtonClassName}
            disabled={schedule.isFetching}
            onClick={() => void schedule.refetch()}
          >
            {schedule.isFetching ? 'Загружаем…' : 'Повторить загрузку'}
          </button>
        </div>
      )}

      {!schedule.isPending && !schedule.isError && schedule.items.length === 0 && (
        <p className="text-zinc-600">
          {isParticipating
            ? 'У вас пока нет предстоящих встреч в качестве участника.'
            : 'У вас пока нет предстоящих встреч в качестве организатора.'}
        </p>
      )}

      {Array.from(groups, ([day, group]) => (
        <div key={day} className="min-w-0">
          <h3 className="mb-3 font-semibold">{group.label}</h3>
          <ul className="flex flex-col divide-y divide-zinc-200">
            {group.items.map((item) => (
              <li key={item.id} className="flex min-w-0 flex-col items-start gap-2 py-4">
                <TransitionLink
                  href={item.href}
                  className="max-w-full rounded-sm font-semibold wrap-break-word underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  {item.title}
                </TransitionLink>
                <EventTime startsAt={item.startsAt} locationType={item.locationType} className="text-sm" />
                <p className="max-w-full text-sm wrap-break-word text-zinc-600">{item.location}</p>
                <span className="rounded-lg bg-zinc-100 px-3 py-1 text-sm">{item.statusLabel}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {browserTimeZone && schedule.items.length > visibleCount && (
        <button
          type="button"
          className={secondaryButtonClassName}
          onClick={() => setVisibleCount((count) => count + 10)}
        >
          Показать ещё
        </button>
      )}

      <TransitionLink
        href={isParticipating ? ERoutesEnum.MyParticipations : ERoutesEnum.MyEvents}
        className="self-start rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        {isParticipating ? 'Все мои участия' : 'Все мои встречи'}
      </TransitionLink>
    </div>
  );
};
