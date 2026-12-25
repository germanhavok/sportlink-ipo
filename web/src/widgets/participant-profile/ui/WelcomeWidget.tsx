'use client';

import { OnboardingWizard } from '@/features/participant-profile';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { parseReturnToPath } from '@/shared/lib/returnTo';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { ParticipantOnly } from './ParticipantOnly';
import { ProfileLoadError } from './ProfileLoadError';
import { WelcomeSkeleton } from './ProfileSkeletons';
import { useProfileData } from './useProfileData';

interface IWelcomeWidgetProps {
  returnTo?: string;
}

const WelcomeContent = ({ returnTo }: IWelcomeWidgetProps) => {
  const router = useTransitionRouter();
  const { profile, sports, isPending, error, retry } = useProfileData();

  if (error) {
    return <ProfileLoadError error={error} onRetry={retry} />;
  }
  if (isPending || !profile || !sports) {
    return <WelcomeSkeleton />;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose px-1 text-body-large text-zinc-700">
        Три коротких вопроса — и мы будем предлагать встречи, которые вам подходят. Любой можно пропустить.
      </p>
      <OnboardingWizard
        profile={profile}
        sports={sports}
        onFinished={() => router.push(returnTo ?? ERoutesEnum.Home)}
      />
    </div>
  );
};

/** Показывает знакомство участнику и позволяет продолжить исходный сценарий без заполнения анкеты. */
export const WelcomeWidget = ({ returnTo }: IWelcomeWidgetProps) => {
  const safeReturnTo = parseReturnToPath(returnTo);

  return (
    <ParticipantOnly title="Знакомство" fallback={<WelcomeSkeleton />}>
      <div className="flex flex-col gap-4">
        {safeReturnTo && (
          <TransitionLink href={safeReturnTo} className={primaryButtonClassName}>
            Заполнить позже и продолжить
          </TransitionLink>
        )}
        <WelcomeContent returnTo={safeReturnTo} />
      </div>
    </ParticipantOnly>
  );
};
