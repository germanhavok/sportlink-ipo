import { Skeleton } from '@/shared/ui/Skeleton';

interface ISportListSkeletonProps {
  count: number;
  label: string;
}

/** Колонка плиток результата поиска или подсказок: высота плитки `min-h-14`. */
export const SportListSkeleton = ({ count, label }: ISportListSkeletonProps) => (
  <div role="status" aria-label={label}>
    <span className="sr-only">{label}…</span>
    <Skeleton count={count} className="h-14 w-full rounded-xl" containerClassName="gap-2" />
  </div>
);

/** Сетка популярных видов спорта в тех же колонках, что и настоящие плитки. */
export const PopularSportsSkeleton = () => (
  <div role="status" aria-label="Загружаем популярные виды спорта">
    <span className="sr-only">Загружаем популярные виды спорта…</span>
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 tablet-md:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  </div>
);

/** Кнопка «Показать все» под полем поиска, пока справочник ещё не пришёл. */
export const ShowAllSportsSkeleton = () => <Skeleton className="h-13 w-full rounded-[15px]" />;
