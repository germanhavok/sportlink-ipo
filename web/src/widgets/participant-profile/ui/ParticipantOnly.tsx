'use client';

import { getParticipantAccess } from '@/entities/account';
import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

export interface IParticipantOnlyProps {
  /** Заголовок для гостя и чужой роли: что это за страница. */
  title: string;
  /** Пока проверяем аккаунт. */
  fallback: ReactNode;
  children: ReactNode;
}

/** Показывает содержимое только участнику; гостю — вход, организации и администратору — объяснение и выход дальше. */
export const ParticipantOnly = ({ title, fallback, children }: IParticipantOnlyProps) => {
  const meQuery = useQuery(getMeQueryOptions());
  const openAuthModal = useAuthModalStore((store) => store.open);
  const access = getParticipantAccess({ me: meQuery.data, isLoading: meQuery.isPending });

  if (meQuery.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(meQuery.error)} />
        <Button className={secondaryButtonClassName} onPress={() => void meQuery.refetch()}>
          Повторить
        </Button>
      </div>
    );
  }

  if (access === 'loading') {
    return fallback;
  }

  if (access === 'guest') {
    return (
      <PageMessage title={title} description="Войдите в аккаунт участника, чтобы продолжить.">
        <Button type="button" className={primaryButtonClassName} onPress={openAuthModal}>
          Войти
        </Button>
        <TransitionLink href={ERoutesEnum.Register} className={secondaryButtonClassName}>
          Зарегистрироваться
        </TransitionLink>
      </PageMessage>
    );
  }

  if (access === 'forbidden') {
    return (
      <PageMessage
        title={title}
        description="Этот раздел — для участников: здесь выбирают виды спорта, удобное время и расстояние для подбора встреч."
      >
        <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
          Календарь мероприятий
        </TransitionLink>
      </PageMessage>
    );
  }

  return children;
};
