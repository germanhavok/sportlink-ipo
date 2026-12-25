'use client';

import { InviteAcceptSection, InviteCard } from '@/features/invites';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getInviteQueryOptions } from '@/shared/api/invites/api/getInvite';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';

export interface IInvitePageContentProps {
  token: string;
}

const InvitePageContent = ({ token }: IInvitePageContentProps) => {
  const { data: preview, isPending, isError, error, refetch } = useQuery(getInviteQueryOptions(token));

  const renderContent = () => {
    if (isPending) {
      return (
        <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label="Загрузка приглашения">
          <Skeleton loading className="h-10 w-2/3 rounded-lg" />
          <Skeleton loading className="h-56 w-full rounded-xl" />
        </div>
      );
    }

    if (isError) {
      return (
        <PageMessage title="Приглашение" description="Не получилось загрузить приглашение.">
          <div className="flex w-full flex-col items-start gap-4">
            <ErrorAlert message={getApiErrorMessage(error)} />
            <Button type="button" className={primaryButtonClassName} onPress={() => void refetch()}>
              Попробовать ещё раз
            </Button>
          </div>
        </PageMessage>
      );
    }

    if (preview === null) {
      return (
        <PageMessage
          title="Приглашение не найдено"
          description="Проверьте, что ссылка скопирована целиком, или попросите организатора прислать её ещё раз. А пока можно посмотреть другие мероприятия."
        >
          <TransitionLink href={ERoutesEnum.Events} className={primaryButtonClassName}>
            Все мероприятия
          </TransitionLink>
        </PageMessage>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        <InviteCard preview={preview} />
        <InviteAcceptSection token={token} preview={preview} />
      </div>
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12">
      {renderContent()}
    </main>
  );
};

export default InvitePageContent;
