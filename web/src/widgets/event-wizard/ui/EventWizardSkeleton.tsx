import { Skeleton } from '@/shared/ui/Skeleton';

/** Заготовка мастера создания встречи: прогресс, заголовок шага, варианты выбора и кнопки навигации. */
export const EventWizardSkeleton = () => (
  <div
    role="status"
    aria-label="Загружаем мастер создания встречи"
    className="flex flex-col gap-6 rounded-xl bg-background p-5 tablet-md:p-8"
  >
    <div className="flex flex-col gap-2">
      <Skeleton className="h-5 w-24 rounded-md" />
      <Skeleton className="h-2 w-full rounded-full" />
    </div>
    <div className="flex flex-col gap-2">
      <Skeleton className="h-9 w-64 max-w-full rounded-md" />
      <Skeleton className="h-6 w-96 max-w-full rounded-md" />
    </div>
    <div className="grid grid-cols-1 gap-3 tablet-sm:grid-cols-2">
      <Skeleton count={6} className="h-14 w-full rounded-xl" containerClassName="contents" />
    </div>
    <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:justify-end">
      <Skeleton className="h-12 w-full rounded-(--sl-radius-control) tablet-sm:w-40" />
    </div>
    <span className="sr-only">Загружаем мастер создания встречи</span>
  </div>
);
