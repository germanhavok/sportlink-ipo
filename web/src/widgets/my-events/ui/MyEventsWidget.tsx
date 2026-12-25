'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { OwnEventsList } from '@/features/organizer-cabinet';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, shouldRetryRequest } from '@/shared/api/errors';
import { eventKeys, getOwnEvents } from '@/shared/api/myEvents';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Plus } from '@gravity-ui/icons';
import { useQuery } from '@tanstack/react-query';
import { DuplicateEventButton } from './DuplicateEventButton';

/**
 * Рендерит мои мероприятия с вкладками «Предстоящие» и «Прошедшие» и переходом к созданию. Черновики и снятые
 * с публикации записи видны только здесь — в публичном календаре их нет. Доступ — любому вошедшему
 * участнику и организации после одобрения.
 */
export const MyEventsWidget = () => {
  const openAuthModal = useAuthModalStore((store) => store.open);
  const meQuery = useQuery(getMeQueryOptions());
  const me = meQuery.data ?? null;
  const isOrganization = me?.role === 'organization';
  const hasAccess = me?.role === 'user' || (isOrganization && me.organization?.status === 'approved');

  const eventsQuery = useQuery({
    queryKey: [...eventKeys.list(), me?.id ?? null],
    queryFn: ({ signal }) => getOwnEvents(undefined, signal),
    enabled: hasAccess,
    retry: shouldRetryRequest,
  });

  if (meQuery.isError)
    return <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(meQuery.error)} />;

  if (meQuery.isPending) {
    return (
      <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label="Загрузка списка мероприятий">
        <Skeleton loading className="h-10 w-1/2 rounded-lg" />
        <Skeleton loading className="h-40 w-full rounded-xl" />
        <Skeleton loading className="h-40 w-full rounded-xl" />
        <span className="sr-only">Загружаем список мероприятий…</span>
      </div>
    );
  }

  if (me === null) {
    return (
      <PageMessage
        title="Мои мероприятия"
        description="Здесь появятся ваши встречи: заявки на участие, список записавшихся и управление мероприятием. Войдите в аккаунт, чтобы продолжить."
      >
        <button type="button" className={primaryButtonClassName} onClick={openAuthModal}>
          Войти
        </button>
        <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
          Календарь мероприятий
        </TransitionLink>
      </PageMessage>
    );
  }

  if (!hasAccess) {
    return isOrganization ? (
      <PageMessage
        title="Мероприятия появятся после одобрения"
        description="Заявка вашей организации ещё не одобрена. Статус и причина решения — в кабинете организации."
      >
        <TransitionLink href={ERoutesEnum.MyOrganization} className={primaryButtonClassName}>
          Кабинет организации
        </TransitionLink>
      </PageMessage>
    ) : (
      <PageMessage
        title="Раздел недоступен для этого аккаунта"
        description="Мои мероприятия есть у участников и одобренных организаций."
      >
        <TransitionLink href={ERoutesEnum.Home} className={primaryButtonClassName}>
          На главную
        </TransitionLink>
      </PageMessage>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="min-w-0 text-title font-semibold text-foreground">Мои мероприятия</h1>
        <TransitionLink href={ERoutesEnum.CreateEvent} className={cn(primaryButtonClassName, 'shrink-0')}>
          <Plus width={20} height={20} aria-hidden="true" />
          Создать
        </TransitionLink>
      </div>

      <OwnEventsList
        events={eventsQuery.data?.items}
        total={eventsQuery.data?.total}
        isPending={eventsQuery.isPending}
        error={eventsQuery.error}
        onRetry={() => void eventsQuery.refetch()}
        canCreate={!isOrganization}
        renderCardAction={(event) => <DuplicateEventButton event={event} />}
      />
    </div>
  );
};
