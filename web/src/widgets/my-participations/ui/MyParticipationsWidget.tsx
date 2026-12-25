'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getMyParticipationsQueryOptions } from '@/shared/api/participations/api/getMyParticipations';
import type { IMyParticipationsQuery, IMyParticipationsScope } from '@/shared/api/participations/model/types';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { pluralRu } from '@/shared/lib/plural';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { KeyboardEvent, useRef, useState } from 'react';
import { getMyParticipationCard } from '../model/getMyParticipationCard';
import { MyParticipationCard } from './MyParticipationCard';

const PAGE_LIMIT = 10;

type IStatusFilter = NonNullable<IMyParticipationsQuery['status']>;
type IStatusFilterValue = IStatusFilter | 'all';

const SCOPE_TABS: { value: IMyParticipationsScope; label: string }[] = [
  { value: 'upcoming', label: 'Предстоящие' },
  { value: 'past', label: 'Прошедшие' },
];

const STATUS_FILTERS: { value: IStatusFilterValue; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'confirmed', label: 'Записан' },
  { value: 'pending', label: 'На рассмотрении' },
  { value: 'rejected', label: 'Отклонено' },
];

const getTabId = (scope: IMyParticipationsScope) => `my-participations-tab-${scope}`;
const PANEL_ID = 'my-participations-panel';

const tabClassName = (isActive: boolean) =>
  cn(
    'h-12 min-w-0 flex-1 rounded-full px-5 text-base font-medium tablet-sm:flex-none',
    'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
    'outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2',
    isActive ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-zinc-200',
  );

const chipClassName = (isActive: boolean) =>
  cn(
    'min-h-11 min-w-11 rounded-full border-2 px-4 py-2 text-base font-medium',
    'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
    'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-foreground',
    isActive
      ? 'border-accent bg-accent text-accent-foreground hover:border-accent-hover hover:bg-accent-hover'
      : 'border-zinc-500 bg-background text-foreground hover:border-foreground',
  );

/**
 * Рендерит записи участника с периодами, статусами и причинами отказа. Показывает приглашение
 * без фильтров только после подтверждения, что записей нет ни в одном периоде.
 */
export const MyParticipationsWidget = () => {
  const openAuthModal = useAuthModalStore((store) => store.open);
  const meQuery = useQuery(getMeQueryOptions());
  const me = meQuery.data ?? null;
  const isParticipant = me?.role === 'user';

  const [scope, setScope] = useState<IMyParticipationsScope>('upcoming');
  const [statusFilter, setStatusFilter] = useState<IStatusFilterValue>('all');
  const [page, setPage] = useState(1);
  const tabRefs = useRef<Partial<Record<IMyParticipationsScope, HTMLButtonElement | null>>>({});

  const query: IMyParticipationsQuery = {
    scope,
    page,
    limit: PAGE_LIMIT,
    ...(statusFilter !== 'all' && { status: statusFilter }),
  };

  const participationsQuery = useQuery({
    ...getMyParticipationsQueryOptions(query, isParticipant ? me.id : undefined),
    // Список не мигает скелетоном при смене вкладки, фильтра или страницы.
    placeholderData: keepPreviousData,
  });

  const checkEmptyHistory =
    scope === 'upcoming' &&
    statusFilter === 'all' &&
    !participationsQuery.isPlaceholderData &&
    participationsQuery.isSuccess &&
    participationsQuery.data.total === 0;
  const pastParticipationsQuery = useQuery({
    ...getMyParticipationsQueryOptions({ scope: 'past', page: 1, limit: 1 }, isParticipant ? me.id : undefined),
    enabled: isParticipant && checkEmptyHistory,
  });

  const changeScope = (next: IMyParticipationsScope) => {
    setScope(next);
    setPage(1);
  };

  const changeStatusFilter = (next: IStatusFilterValue) => {
    setStatusFilter(next);
    setPage(1);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = SCOPE_TABS.findIndex((tab) => tab.value === scope);
    let nextIndex: number;

    if (event.key === 'ArrowRight') nextIndex = (index + 1) % SCOPE_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + SCOPE_TABS.length) % SCOPE_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = SCOPE_TABS.length - 1;
    else return;

    event.preventDefault();
    const next = SCOPE_TABS[nextIndex].value;
    changeScope(next);
    tabRefs.current[next]?.focus();
  };

  if (meQuery.isError)
    return <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(meQuery.error)} />;

  if (me !== null && !isParticipant)
    return (
      <PageMessage title="Записи — для участников" description="Этот раздел доступен только обычным пользователям.">
        <TransitionLink href={ERoutesEnum.Events} className={secondaryButtonClassName}>
          Календарь мероприятий
        </TransitionLink>
      </PageMessage>
    );

  if (meQuery.isPending) return <ListSkeleton />;

  if (me === null) {
    return (
      <PageMessage
        title="Мои записи"
        description="Здесь будут встречи, на которые вы записались, и ответы организаторов. Войдите в аккаунт, чтобы их увидеть."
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

  const data = participationsQuery.data;
  const cards = data ? data.items.map((item) => getMyParticipationCard(item)) : [];
  const total = data?.total ?? 0;
  const isFirstLoad = participationsQuery.isPending;
  const isUpdating = participationsQuery.isPlaceholderData || participationsQuery.isFetching;
  const hasFilters = statusFilter !== 'all';

  if (checkEmptyHistory && pastParticipationsQuery.isPending) return <ListSkeleton />;

  if (checkEmptyHistory && pastParticipationsQuery.isSuccess && pastParticipationsQuery.data.total === 0) {
    return (
      <EmptyState
        scope="upcoming"
        hasFilters={false}
        onResetFilters={() => changeStatusFilter('all')}
        onShowUpcoming={() => changeScope('upcoming')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-title font-semibold text-foreground">Мои записи</h1>
        <p className="text-body-large text-zinc-700">Встречи, на которые вы записались или подали заявку.</p>
      </div>

      <div
        role="tablist"
        aria-label="Период"
        className="flex w-full gap-1 self-start rounded-full bg-zinc-100 p-1 tablet-sm:w-fit"
      >
        {SCOPE_TABS.map((tab) => {
          const isActive = tab.value === scope;

          return (
            <button
              key={tab.value}
              ref={(node) => {
                tabRefs.current[tab.value] = node;
              }}
              type="button"
              role="tab"
              id={getTabId(tab.value)}
              aria-selected={isActive}
              aria-controls={PANEL_ID}
              tabIndex={isActive ? 0 : -1}
              className={tabClassName(isActive)}
              onClick={() => changeScope(tab.value)}
              onKeyDown={handleTabKeyDown}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div id={PANEL_ID} role="tabpanel" aria-labelledby={getTabId(scope)} className="flex flex-col gap-6">
        <div role="group" aria-label="Фильтр по статусу записи" className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={statusFilter === filter.value}
              className={chipClassName(statusFilter === filter.value)}
              onClick={() => changeStatusFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {isFirstLoad && !participationsQuery.isError && <ListSkeleton withHeading={false} />}

        {participationsQuery.isError && (
          <div className="flex flex-col items-start gap-3">
            <ErrorAlert title="Не удалось загрузить записи" message={getApiErrorMessage(participationsQuery.error)} />
            <Button onPress={() => void participationsQuery.refetch()}>Повторить</Button>
          </div>
        )}

        {data && cards.length === 0 && !participationsQuery.isError && (
          <EmptyState
            scope={scope}
            hasFilters={hasFilters}
            onResetFilters={() => changeStatusFilter('all')}
            onShowUpcoming={() => changeScope('upcoming')}
          />
        )}

        {data && cards.length > 0 && (
          <>
            <p className="text-base text-zinc-600" role="status">
              Найдено: {total} {pluralRu(total, ['запись', 'записи', 'записей'])}
            </p>
            <ul
              aria-busy={isUpdating}
              className={cn('flex flex-col gap-4', participationsQuery.isPlaceholderData && 'opacity-60')}
            >
              {cards.map((card) => (
                <MyParticipationCard key={card.participationId} card={card} />
              ))}
            </ul>
          </>
        )}

        {data && (page > 1 || total > PAGE_LIMIT) && (
          <nav aria-label="Страницы списка записей" className="flex flex-wrap items-center gap-4">
            <Button isDisabled={page === 1 || isUpdating} onPress={() => setPage((current) => current - 1)}>
              Назад
            </Button>
            <span>Страница {page}</span>
            <Button
              isDisabled={page * PAGE_LIMIT >= total || isUpdating}
              onPress={() => setPage((current) => current + 1)}
            >
              Далее
            </Button>
          </nav>
        )}
      </div>
    </div>
  );
};

const ListSkeleton = ({ withHeading = true }: { withHeading?: boolean }) => (
  <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label="Загрузка списка записей">
    {withHeading && <Skeleton loading className="h-10 w-1/2 rounded-lg" />}
    <Skeleton loading count={3} containerClassName="gap-4" className="h-40 w-full rounded-2xl" />
    <span className="sr-only">Загружаем список записей…</span>
  </div>
);

interface IEmptyStateProps {
  scope: IMyParticipationsScope;
  hasFilters: boolean;
  onResetFilters: () => void;
  onShowUpcoming: () => void;
}

/** Пустой список: у каждого варианта есть следующее действие, тупиков нет. */
const EmptyState = ({ scope, hasFilters, onResetFilters, onShowUpcoming }: IEmptyStateProps) => {
  if (hasFilters) {
    return (
      <PageMessage
        title="Нет записей с таким статусом"
        description={
          scope === 'upcoming'
            ? 'Среди предстоящих встреч таких записей нет. Покажите все, чтобы увидеть остальные.'
            : 'Среди прошедших встреч таких записей нет. Покажите все, чтобы увидеть остальные.'
        }
        headingLevel="h2"
      >
        <button type="button" className={primaryButtonClassName} onClick={onResetFilters}>
          Показать все
        </button>
      </PageMessage>
    );
  }

  if (scope === 'past') {
    return (
      <PageMessage
        title="Прошедших встреч пока нет"
        description="Когда встречи, на которые вы записались, пройдут, они появятся здесь."
        headingLevel="h2"
      >
        <button type="button" className={primaryButtonClassName} onClick={onShowUpcoming}>
          Показать предстоящие
        </button>
      </PageMessage>
    );
  }

  return (
    <PageMessage
      title="Вы пока никуда не записаны"
      description="Выберите встречу в календаре и запишитесь — она появится в этом списке."
      headingLevel="h2"
    >
      <TransitionLink href={ERoutesEnum.Events} className={primaryButtonClassName}>
        Найти встречу
      </TransitionLink>
    </PageMessage>
  );
};
