'use client';

import { OrganizationApplicationNotice } from '@/entities/organization';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import type { IMe } from '@/shared/api/auth/model/types';
import { getMyNotificationsQueryOptions } from '@/shared/api/notifications/api/getMyNotifications';
import { getUnreadNotificationsCountQueryOptions } from '@/shared/api/notifications/api/getUnreadNotificationsCount';
import { getMarkNotificationsReadMutationOptions } from '@/shared/api/notifications/api/markNotificationsRead';
import type { INotification } from '@/shared/api/notifications/model/types';
import { cn } from '@/shared/lib/cn';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { HeaderHint } from '@/shared/ui/HeaderHint';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Envelope, Xmark } from '@gravity-ui/icons';
import { Button, Popover } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import {
  formatNotificationTime,
  formatUnreadCount,
  getNotificationCategory,
  getNotificationHref,
  groupNotifications,
} from '../model/presentation';
import { useNotificationsBellStore } from '../model/store';

export interface IAuthenticatedNotificationsBellProps {
  userId: number;
  organization: IMe['organization'];
}

/** Рендерит кнопку уведомлений только после определения вошедшего аккаунта; пока аккаунт неизвестен, держит её место. */
export const NotificationsBell = () => {
  const { data: me, isPending } = useQuery(
    getMeQueryOptions({
      refetchInterval: (query) => (query.state.data?.organization?.status === 'pending' ? 30_000 : false),
      refetchIntervalInBackground: false,
    }),
  );
  if (isPending) {
    return (
      <div role="status" aria-label="Загружаем уведомления" className="shrink-0">
        <Skeleton className="size-(--sl-touch-min) rounded-(--sl-radius-control)" />
      </div>
    );
  }
  return me ? <AuthenticatedNotificationsBell key={me.id} userId={me.id} organization={me.organization} /> : null;
};

/** Показывает уведомления и статус заявки организации с безопасными переходами к событиям, постам и профилям. */
const AuthenticatedNotificationsBell = ({ userId, organization }: IAuthenticatedNotificationsBellProps) => {
  const hintId = useId();
  const timeZone = useBrowserTimeZone();
  const queryClient = useQueryClient();
  const isOpen = useNotificationsBellStore((store) => store.userId === userId);
  const open = useNotificationsBellStore((store) => store.open);
  const close = useNotificationsBellStore((store) => store.close);
  const count = useQuery(getUnreadNotificationsCountQueryOptions(userId));
  const notifications = useQuery(
    getMyNotificationsQueryOptions(userId, {
      enabled: isOpen,
      staleTime: 0,
      refetchInterval: 30_000,
      refetchIntervalInBackground: false,
    }),
  );
  const read = useMutation(
    getMarkNotificationsReadMutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyNotifications, userId] }),
          queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetUnreadNotificationsCount, userId] }),
        ]);
      },
    }),
  );
  const unreadCount = count.data?.count;
  const groups = timeZone ? groupNotifications(notifications.data?.items ?? [], new Date(), timeZone) : [];

  const readNotification = (item: INotification) => {
    if (!item.readAt) read.mutate({ ids: [item.id] });
  };

  return (
    <>
      <HeaderHint id={hintId} text="Уведомления">
        <Popover isOpen={isOpen} onOpenChange={(value) => (value ? open(userId) : close())}>
          <Button
            isIconOnly
            className="sl-header-action sl-header-action--icon relative shrink-0"
            aria-label={unreadCount === undefined ? 'Уведомления' : `Уведомления, непрочитанных: ${unreadCount}`}
            aria-describedby={hintId}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
          >
            <Envelope width={28} height={28} aria-hidden="true" />
            {count.isPending && (
              <Skeleton containerClassName="absolute -top-1 -right-1" className="size-6 rounded-full" />
            )}
            {unreadCount !== undefined && unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 min-w-6 rounded-full bg-accent px-1 text-sm font-semibold text-accent-foreground"
              >
                {formatUnreadCount(unreadCount)}
              </span>
            )}
          </Button>
          <Popover.Content placement="bottom end" offset={10} className="sl-notifications-popover">
            <Popover.Dialog aria-label="Уведомления" className="sl-notifications-dialog">
              <header className="mb-4 flex flex-row items-start justify-between gap-4">
                <div>
                  <Popover.Heading className="text-xl font-bold">Уведомления</Popover.Heading>
                  <p className="text-base text-zinc-600">Последние 20 уведомлений</p>
                </div>
                <Button
                  isIconOnly
                  className={cn(secondaryButtonClassName, 'size-12 shrink-0 p-0')}
                  aria-label="Закрыть уведомления"
                  onPress={close}
                >
                  <Xmark width={24} height={24} aria-hidden="true" />
                </Button>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {organization && <OrganizationApplicationNotice organization={organization} />}
                {(count.isError || read.isError) && (
                  <div role="alert" className="my-3 space-y-2">
                    <p className="text-base text-foreground-error">
                      {read.isError
                        ? 'Не удалось отметить уведомления прочитанными.'
                        : 'Не удалось обновить счётчик уведомлений.'}
                    </p>
                    <Button
                      className={secondaryButtonClassName}
                      isDisabled={read.isPending}
                      onPress={() => {
                        if (read.isError && read.variables) read.mutate(read.variables);
                        else void count.refetch();
                      }}
                    >
                      Попробовать ещё раз
                    </Button>
                  </div>
                )}
                {notifications.isPending || !timeZone ? (
                  <div role="status" aria-label="Загрузка уведомлений" className="py-4">
                    <Skeleton count={3} containerClassName="gap-2" className="h-32 w-full rounded-xl" />
                    <span className="sr-only">Загрузка уведомлений…</span>
                  </div>
                ) : notifications.isError && !notifications.data ? (
                  <div role="alert" className="space-y-4 py-6">
                    <p className="text-body-large">Не удалось загрузить уведомления.</p>
                    <Button
                      className={secondaryButtonClassName}
                      onPress={() => {
                        void notifications.refetch();
                      }}
                    >
                      Попробовать ещё раз
                    </Button>
                  </div>
                ) : groups.length === 0 ? (
                  <p className="py-8 text-body-large text-zinc-600">Новых уведомлений нет</p>
                ) : (
                  <>
                    {notifications.isError && (
                      <p role="alert" className="py-3 text-base text-foreground-error">
                        Не удалось обновить список. Показаны последние загруженные уведомления.
                      </p>
                    )}
                    {groups.map((group) => (
                      <section key={group.title} aria-label={group.title} className="py-3">
                        <h3 className="mb-2 text-base font-semibold text-zinc-600">{group.title}</h3>
                        <ul className="space-y-2">
                          {group.items.map((item) => {
                            const href = getNotificationHref(item.link, item.type);
                            const category = getNotificationCategory(item.type);
                            const content = (
                              <>
                                {category && (
                                  <span className="flex items-center gap-2 text-sm text-zinc-600">
                                    <category.Icon width={18} height={18} aria-hidden="true" />
                                    {category.label}
                                  </span>
                                )}
                                <span className="flex items-center gap-2 font-semibold">
                                  {!item.readAt && (
                                    <span className="text-accent">
                                      ●<span className="sr-only"> Непрочитано. </span>
                                    </span>
                                  )}
                                  {item.title}
                                </span>
                                <span className="whitespace-pre-line text-zinc-700">{item.body}</span>
                                <time dateTime={item.createdAt} className="text-sm text-zinc-600">
                                  {formatNotificationTime(item.createdAt, new Date(), timeZone)}
                                </time>
                              </>
                            );
                            const className = cn(
                              'flex w-full flex-col gap-2 rounded-xl border p-4 text-left text-base wrap-anywhere text-foreground',
                              'outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0',
                              item.readAt ? 'border-border bg-surface' : 'border-accent/40 bg-surface-secondary',
                            );
                            return (
                              <li key={item.id}>
                                {href ? (
                                  <TransitionLink
                                    href={href}
                                    className={cn(className, 'hover:border-accent')}
                                    onClick={() => {
                                      readNotification(item);
                                      close();
                                    }}
                                  >
                                    {content}
                                  </TransitionLink>
                                ) : item.readAt ? (
                                  <div className={className}>{content}</div>
                                ) : (
                                  <Button
                                    className={cn(
                                      className,
                                      'h-auto items-stretch justify-start font-normal whitespace-normal hover:border-accent',
                                    )}
                                    isDisabled={read.isPending}
                                    onPress={() => readNotification(item)}
                                  >
                                    {content}
                                    <span className="text-accent underline">Отметить прочитанным</span>
                                  </Button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </>
                )}
              </div>
              <footer className="mt-4 border-t border-separator pt-4">
                <Button
                  className={secondaryButtonClassName}
                  isPending={read.isPending}
                  isDisabled={
                    read.isPending ||
                    !(unreadCount ? unreadCount > 0 : notifications.data?.items.some((item) => !item.readAt))
                  }
                  onPress={() => read.mutate({})}
                >
                  Прочитать все
                </Button>
              </footer>
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      </HeaderHint>
      {read.isError && !isOpen && (
        <p role="alert" className="text-base text-foreground-error">
          Не удалось отметить уведомление прочитанным. Откройте уведомления и попробуйте ещё раз.
        </p>
      )}
    </>
  );
};
