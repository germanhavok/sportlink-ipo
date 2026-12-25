'use client';

import { ProfileEditor } from '@/features/participant-profile';
import { PublicProfileEditor } from '@/features/public-profile';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useSearchParams } from 'next/navigation';
import { ParticipantOnly } from './ParticipantOnly';
import { ProfileLoadError } from './ProfileLoadError';
import { ProfileOverview } from './ProfileOverview';
import { ProfileSkeleton } from './ProfileSkeletons';
import { useProfileData } from './useProfileData';

const MyProfileContent = () => {
  const { profile, sports, error, retry } = useProfileData();
  const searchParams = useSearchParams();

  if (!profile || !sports) {
    return error ? <ProfileLoadError error={error} onRetry={retry} /> : <ProfileSkeleton />;
  }

  return (
    <>
      {error && <ProfileLoadError error={error} onRetry={retry} />}
      {searchParams.get('tab') === 'settings' ? (
        <ProfileEditor profile={profile} sports={sports} />
      ) : (
        <ProfileOverview profile={profile} />
      )}
    </>
  );
};

/** Показывает обзор, настройки подбора или отдельный редактор публичной страницы участника; сохраняет загруженное содержимое при ошибке фонового обновления. */
export const MyProfileWidget = () => {
  const tab = useSearchParams().get('tab');
  const settings = tab === 'settings';
  const publicPage = tab === 'public';
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 tablet-md:flex-row tablet-md:items-end tablet-md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-title font-semibold text-foreground">
            {publicPage ? 'Публичная страница' : settings ? 'Настройки профиля' : 'Мой профиль'}
          </h1>
          <p className="max-w-prose text-body-large text-zinc-700">
            {publicPage
              ? 'Вы решаете, что рассказать о себе и какие встречи показать другим.'
              : settings
                ? 'Ваши имя и логин, интересы, удобное время и расстояние для подбора встреч.'
                : 'Ваши ближайшие встречи и важные действия.'}
          </p>
        </div>
        <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
          К мероприятиям
        </TransitionLink>
      </div>
      <ParticipantOnly title="Мой профиль" fallback={<ProfileSkeleton />}>
        {publicPage ? <PublicProfileEditor /> : <MyProfileContent />}
      </ParticipantOnly>
    </div>
  );
};
