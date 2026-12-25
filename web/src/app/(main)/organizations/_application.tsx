'use client';

import { OrganizationApplicationNotice } from '@/entities/organization';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';

/** Показывает владельцу заявку отдельно от публичной выдачи и обновляет ожидающее решение. */
export const MyOrganizationApplication = () => {
  const query = useQuery(
    getMeQueryOptions({
      refetchOnMount: 'always',
      refetchOnWindowFocus: 'always',
      refetchInterval: (state) => (state.state.data?.organization?.status === 'pending' ? 30_000 : false),
      refetchIntervalInBackground: false,
    }),
  );
  const organization = query.data?.role === 'organization' ? query.data.organization : null;

  // Пока грузится аккаунт — подложка под будущий блок заявки, чтобы список не прыгал
  if (query.isPending) {
    return (
      <div role="status" aria-busy="true" aria-label="Загрузка статуса заявки">
        <Skeleton loading className="h-24 w-full rounded-(--sl-radius-card)" />
      </div>
    );
  }

  if (!organization || organization.status === 'approved') return null;

  return (
    <div className="flex flex-col gap-2">
      <OrganizationApplicationNotice organization={organization} />
      {query.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-base text-foreground-error">
          <p>Не удалось обновить статус заявки. Показаны последние полученные данные.</p>
          <Button
            className={secondaryButtonClassName}
            isPending={query.isFetching}
            onPress={() => void query.refetch()}
          >
            Обновить статус
          </Button>
        </div>
      )}
    </div>
  );
};
