'use client';

import { OrganizationCard } from '@/entities/organization';
import {
  getOrganizationsListUrl,
  getTotalPages,
  ORGANIZATIONS_PAGE_SIZE,
  OrganizationsSearchForm,
} from '@/features/organizations-search';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getPublicOrganizationsQueryOptions } from '@/shared/api/organizations/api/getPublicOrganizations';
import { cn } from '@/shared/lib/cn';
import { getPageTokens } from '@/shared/lib/pagination';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  focusRingClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Button, Pagination } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { MyOrganizationApplication } from './_application';

export interface IOrganizationsPageContentProps {
  search: string;
  page: number;
}

const paginationControlClassName = cn('min-h-12 min-w-12 text-base', focusRingClassName);

/** Рендерит каталог организаций; скрывает поиск только при подтверждённом пустом каталоге без фильтров. */
const OrganizationsPageContent = ({ search, page }: IOrganizationsPageContentProps) => {
  const router = useTransitionRouter();
  const goToPage = (next: number) => router.push(getOrganizationsListUrl({ search, page: next }));
  const { data, isPending, isError, error, refetch } = useQuery(
    getPublicOrganizationsQueryOptions({ search: search || undefined, page, limit: ORGANIZATIONS_PAGE_SIZE }),
  );

  const renderResults = () => {
    if (isPending) {
      return (
        <div
          role="status"
          aria-busy="true"
          aria-label="Загрузка организаций"
          className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} loading className="h-40 w-full rounded-(--sl-radius-card)" />
          ))}
        </div>
      );
    }

    if (isError) {
      return (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert title="Не удалось загрузить список организаций" message={getApiErrorMessage(error)} />
          <Button type="button" className={primaryButtonClassName} onPress={() => void refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      );
    }

    if (data.items.length === 0) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-background p-6">
          <h2 className="text-subtitle font-semibold text-foreground">
            {search ? 'Ничего не нашлось' : 'Пока здесь пусто'}
          </h2>
          <p className="text-body-large text-zinc-700">
            {search
              ? `По запросу «${search}» организаций нет. Попробуйте написать название короче или иначе.`
              : 'Одобренные организации появятся здесь после проверки администратором.'}
          </p>
          {search && (
            <TransitionLink
              href={getOrganizationsListUrl({ search: '', page: 1 })}
              className={secondaryButtonClassName}
            >
              Показать все организации
            </TransitionLink>
          )}
        </div>
      );
    }

    const totalPages = getTotalPages(data.total, data.limit);

    return (
      <div className="flex flex-col gap-6">
        <p className="text-base text-muted" role="status">
          Организаций: {data.total}
        </p>
        <ul className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
          {data.items.map((organization, index) => (
            <li key={organization.id}>
              <OrganizationCard organization={organization} index={index} />
            </li>
          ))}
        </ul>
        {totalPages > 1 && (
          <Pagination
            aria-label="Страницы списка организаций"
            className="w-full flex-col justify-between gap-3 text-base tablet-md:flex-row"
          >
            <Pagination.Summary>
              {(page - 1) * data.limit + 1}–{Math.min(page * data.limit, data.total)} из {data.total}
            </Pagination.Summary>
            {/* На телефоне номера страниц не помещаются в строку — остаются «Назад», «N из M» и «Вперёд» */}
            <Pagination.Content className="w-full justify-between tablet-sm:w-auto">
              <Pagination.Item>
                <Pagination.Previous
                  className={paginationControlClassName}
                  isDisabled={page <= 1}
                  onPress={() => goToPage(page - 1)}
                >
                  <Pagination.PreviousIcon />
                  <span>Назад</span>
                </Pagination.Previous>
              </Pagination.Item>
              {getPageTokens(page, totalPages).map((token) =>
                typeof token === 'number' ? (
                  <Pagination.Item key={token} className="hidden tablet-sm:inline-flex">
                    <Pagination.Link
                      className={paginationControlClassName}
                      isActive={token === page}
                      aria-label={`Страница ${token}`}
                      aria-current={token === page ? 'page' : undefined}
                      onPress={() => goToPage(token)}
                    >
                      {token}
                    </Pagination.Link>
                  </Pagination.Item>
                ) : (
                  <Pagination.Item key={token} className="hidden tablet-sm:inline-flex">
                    <Pagination.Ellipsis />
                  </Pagination.Item>
                ),
              )}
              <Pagination.Item className="px-2 whitespace-nowrap tabular-nums tablet-sm:hidden">
                <span className="sr-only">Страница </span>
                {page} из {totalPages}
              </Pagination.Item>
              <Pagination.Item>
                <Pagination.Next
                  className={paginationControlClassName}
                  isDisabled={page >= totalPages}
                  onPress={() => goToPage(page + 1)}
                >
                  <span>Вперёд</span>
                  <Pagination.NextIcon />
                </Pagination.Next>
              </Pagination.Item>
            </Pagination.Content>
          </Pagination>
        )}
      </div>
    );
  };

  return (
    <main className="sl-page mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 tablet-md:px-6 tablet-md:py-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight tablet-md:text-5xl">Организации</h1>
        <p className="max-w-2xl text-base text-muted tablet-md:text-lg">
          Клубы, секции и сообщества, которые прошли проверку. Откройте страницу организации, чтобы узнать подробности и
          связаться с ней.
        </p>
      </header>
      <MyOrganizationApplication />
      {!(data?.total === 0 && !isError && !search && page === 1) && (
        <section className="rounded-3xl bg-accent/10 p-4 tablet-md:p-6">
          <OrganizationsSearchForm key={search} initialSearch={search} />
        </section>
      )}
      {renderResults()}
    </main>
  );
};

export default OrganizationsPageContent;
