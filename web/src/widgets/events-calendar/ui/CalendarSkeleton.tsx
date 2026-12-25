import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/Skeleton';

export type ICalendarContentVariant = 'cards' | 'grid' | 'map';

interface ICalendarContentSkeletonProps {
  /** Форма будущего содержимого: карточки списка, сетка месяца/недели или карта. */
  variant?: ICalendarContentVariant;
  className?: string;
}

/** Колонки сетки карточек — как у CalendarList: 1 / 2 / 3, лишние карточки скрыты на узких экранах. */
const CARD_VISIBILITY = [
  '',
  'hidden tablet-md:flex',
  'hidden tablet-md:flex',
  'hidden tablet-md:flex',
  'hidden tablet-lg:flex',
  'hidden tablet-lg:flex',
];

/** Заглушка содержимого календаря на время загрузки мероприятий периода. */
export const CalendarContentSkeleton = ({ variant = 'cards', className }: ICalendarContentSkeletonProps) => (
  <div role="status" aria-label="Загружаем мероприятия" className={className}>
    <span className="sr-only">Загружаем мероприятия…</span>
    {variant === 'cards' ? (
      <div aria-hidden="true" className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
        {CARD_VISIBILITY.map((visibility, index) => (
          <Skeleton
            key={index}
            containerClassName={visibility}
            className="h-[26rem] w-full rounded-(--sl-radius-card)"
          />
        ))}
      </div>
    ) : (
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className={cn('w-full rounded-(--sl-radius-card)', variant === 'map' ? 'h-[32rem]' : 'h-[40rem]')} />
      </div>
    )}
  </div>
);

/** Заглушка страницы календаря до гидратации: переключатель режимов, фильтры, период и список. */
export const CalendarScreenSkeleton = () => (
  <div role="status" aria-label="Загружаем календарь" className="flex flex-col gap-6">
    <span className="sr-only">Загружаем календарь…</span>
    <div aria-hidden="true" className="flex flex-col gap-6">
      <Skeleton inline containerClassName="self-start" className="h-12 w-72 max-w-full rounded-full" />
      <Skeleton className="h-52 w-full rounded-(--sl-radius-card)" />
      <Skeleton inline containerClassName="w-48" className="h-6 rounded-lg" />
      <Skeleton inline className="h-12 w-full rounded-(--sl-radius-control)" />
      <CalendarContentSkeleton />
    </div>
  </div>
);

/** Содержимое строки статуса («Мероприятий: N») на время загрузки; сама строка уже role="status". */
export const CalendarCountSkeleton = () => (
  <>
    <span className="sr-only">Считаем мероприятия…</span>
    <div aria-hidden="true">
      <Skeleton inline containerClassName="w-44" className="h-6 rounded-lg" />
    </div>
  </>
);
