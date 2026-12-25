'use client';

import { OnboardingWizardSkeleton, ProfileEditorSkeleton } from '@/features/participant-profile';
import { Skeleton } from '@/shared/ui/Skeleton';
import { useSearchParams } from 'next/navigation';

const onBrandSkeletonClassName = 'bg-(--sl-on-brand)/25';

/** Строка расписания: название, время, место и статус встречи. */
const ScheduleRowsSkeleton = ({ count }: { count: number }) => (
  <div className="flex flex-col divide-y divide-zinc-200">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex flex-col items-start gap-2 py-4">
        <Skeleton className="h-6 w-3/5 max-w-full rounded-lg" />
        <Skeleton className="h-5 w-40 max-w-full rounded-lg" />
        <Skeleton className="h-5 w-2/5 max-w-full rounded-lg" />
        <Skeleton className="h-7 w-28 rounded-lg" />
      </div>
    ))}
  </div>
);

/** Скелетон обзора профиля: те же панели сетки, что у «Мои посты», «Ваш ритм», расписания и карточек. */
export const ProfileOverviewSkeleton = () => (
  <div className="sl-profile-grid" aria-hidden="true">
    <section className="sl-panel sl-profile-wide flex min-w-0 flex-col items-start gap-4">
      <Skeleton className="h-7 w-40 rounded-lg" />
      <Skeleton count={2} className="h-6 w-full max-w-prose rounded-lg" containerClassName="w-full gap-1" />
      <Skeleton className="h-13 w-56 max-w-full rounded-(--sl-radius-control)" />
    </section>
    <section className="sl-panel sl-profile-wide sl-profile-stats">
      <Skeleton className={`h-7 w-32 rounded-lg ${onBrandSkeletonClassName}`} />
      <div className="mt-5 grid grid-cols-3 gap-5">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className={`h-11 w-16 max-w-full rounded-xl ${onBrandSkeletonClassName}`} />
            <Skeleton className={`h-5 w-full rounded-lg ${onBrandSkeletonClassName}`} />
          </div>
        ))}
      </div>
    </section>
    <section className="sl-panel sl-profile-wide min-w-0">
      <Skeleton className="mb-5 h-7 w-44 rounded-lg" />
      <Skeleton className="mb-5 h-11 w-64 max-w-full rounded-xl" />
      <ScheduleRowsSkeleton count={2} />
    </section>
    {[0, 1].map((index) => (
      <section key={index} className="sl-panel flex flex-col items-start gap-4">
        <Skeleton className="h-6 w-36 rounded-lg" />
        <Skeleton className="h-9 w-4/5 max-w-full rounded-xl" />
        <Skeleton className="h-6 w-3/5 max-w-full rounded-lg" />
        <Skeleton className="h-13 w-40 rounded-(--sl-radius-control)" />
      </section>
    ))}
    <section className="sl-panel sl-profile-wide flex flex-col gap-5">
      <Skeleton className="h-7 w-28 rounded-lg" />
      <Skeleton inline count={4} className="h-11 min-w-24 rounded-xl" containerClassName="flex-wrap gap-2" />
      <Skeleton className="h-13 w-60 max-w-full rounded-(--sl-radius-control)" />
    </section>
  </div>
);

/** Скелетон вкладки «Публичная страница»: две панели настроек. */
const PublicProfileSkeleton = () => (
  <div className="flex flex-col gap-6" aria-hidden="true">
    {[0, 1].map((index) => (
      <section key={index} className="sl-panel flex flex-col gap-5">
        <Skeleton className="h-7 w-64 max-w-full rounded-lg" />
        <Skeleton count={2} className="h-6 w-full max-w-prose rounded-lg" containerClassName="gap-1" />
        <Skeleton className="h-13 w-full rounded-(--sl-radius-control) tablet-sm:max-w-md" />
      </section>
    ))}
  </div>
);

/** Скелетон «Моего профиля» по активной вкладке: обзор, настройки подбора или публичная страница. */
export const ProfileSkeleton = () => {
  const tab = useSearchParams().get('tab');

  if (tab === 'settings') {
    return <ProfileEditorSkeleton />;
  }

  return (
    <div role="status" aria-label="Загружаем профиль" className="flex flex-col gap-4">
      <span className="sr-only">Загружаем профиль…</span>
      {tab === 'public' ? <PublicProfileSkeleton /> : <ProfileOverviewSkeleton />}
    </div>
  );
};

/** Скелетон знакомства: строка вступления и карточка мастера. */
export const WelcomeSkeleton = () => (
  <div className="flex flex-col gap-4">
    <Skeleton count={2} className="h-7 w-full max-w-prose rounded-lg" containerClassName="gap-1 px-1" />
    <OnboardingWizardSkeleton />
  </div>
);
