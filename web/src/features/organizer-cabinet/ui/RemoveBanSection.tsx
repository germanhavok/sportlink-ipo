'use client';

import type { IEvent } from '@/entities/event';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getDeleteUnbanEventUserMutationOptions, getEventBansQueryOptions } from '@/shared/api/events/api/eventBans';
import type { IOrganizerParticipation } from '@/shared/api/events/api/getEventParticipations';
import { getOrganizerErrorMessage } from '@/shared/api/events/model/organizerErrors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Ban, LockOpen } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getParticipationActions } from '../model/removeBanSchema';
import { useParticipationPages } from '../model/useParticipationPages';
import { BanModal } from './BanModal';
import { RemoveModal } from './RemoveModal';

const STATUS_LABELS: Record<string, string> = {
  pending: 'заявка',
  confirmed: 'записан',
  waitlisted: 'лист ожидания',
  rejected: 'отклонена',
  cancelled: 'отменена',
  removed: 'исключён',
};

export interface IRemoveBanSectionProps {
  eventId: number;
  event: Pick<IEvent, 'status' | 'startsAt' | 'endsAt'>;
}

/** Одна строка управления участником: имя, статус и действия «Исключить» / «Заблокировать». */
const ParticipantRow = ({
  participation,
  canAct,
  onRemove,
  onBan,
}: {
  participation: IOrganizerParticipation;
  canAct: boolean;
  onRemove: (participation: IOrganizerParticipation) => void;
  onBan: (participation: IOrganizerParticipation) => void;
}) => {
  const actions = getParticipationActions(participation.status);
  const status = STATUS_LABELS[participation.status] ?? participation.status;

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-background p-4 tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body-large font-medium wrap-break-word text-foreground">{participation.user.name}</p>
        <p className="text-base text-zinc-600">{status}</p>
      </div>
      {canAct && (
        <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:flex-none">
          {actions.remove && (
            <Button
              type="button"
              className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
              aria-label={`Исключить участника: ${participation.user.name}`}
              onPress={() => onRemove(participation)}
            >
              Исключить
            </Button>
          )}
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            aria-label={`Заблокировать запись: ${participation.user.name}`}
            onPress={() => onBan(participation)}
          >
            <Ban aria-hidden="true" />
            Заблокировать
          </Button>
        </div>
      )}
    </li>
  );
};

/** Строка блокировки: имя, причина и «Разблокировать». */
const BanRow = ({
  eventId,
  ban,
  onUnbanned,
}: {
  eventId: number;
  ban: import('@/shared/api/events/api/eventBans').IEventBan;
  onUnbanned: (name: string) => void;
}) => {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation(
    getDeleteUnbanEventUserMutationOptions(queryClient, {
      onSuccess: () => onUnbanned(ban.user.name),
    }),
  );

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-background p-4 tablet-sm:flex-row tablet-sm:items-center tablet-sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body-large font-medium wrap-break-word text-foreground">{ban.user.name}</p>
        {ban.reason && <p className="text-base wrap-break-word text-zinc-600">Причина: {ban.reason}</p>}
      </div>
      <Button
        type="button"
        className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
        isPending={isPending}
        aria-label={`Разблокировать: ${ban.user.name}`}
        onPress={() => mutate({ eventId, userId: ban.user.id })}
      >
        <LockOpen aria-hidden="true" />
        Разблокировать
      </Button>
      {error && <ErrorAlert message={getOrganizerErrorMessage(error, 'unban')} />}
    </li>
  );
};

/**
 * Управление составом (D9): у каждого участника «Исключить» и «Заблокировать на этом мероприятии»,
 * ниже — список заблокированных с «Разблокировать». Показывается только у опубликованного мероприятия.
 */
export const RemoveBanSection = ({ eventId, event }: IRemoveBanSectionProps) => {
  const me = useQuery(getMeQueryOptions());
  const userId = me.data?.id ?? null;
  const pages = useParticipationPages(eventId, 'confirmed');
  const bansQuery = useQuery(getEventBansQueryOptions(eventId, userId));
  const [removing, setRemoving] = useState<IOrganizerParticipation | null>(null);
  const [banning, setBanning] = useState<IOrganizerParticipation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  if (event.status !== 'published') return null;

  const bans = bansQuery.data ?? [];
  // Запрос блокировок выключен, пока неизвестен пользователь: скелетон только пока что-то реально грузится
  const isBansLoading = bansQuery.isPending && (me.isPending || bansQuery.isFetching);

  return (
    <section aria-labelledby={`remove-ban-${eventId}-heading`} className="flex flex-col gap-4">
      <h2 id={`remove-ban-${eventId}-heading`} className="text-subtitle font-semibold text-foreground">
        Управление составом
      </h2>
      <p className="text-base text-zinc-700">
        «Исключить» — участник увидит причину и сможет записаться заново. «Заблокировать» — записаться нельзя, пока вы
        не разблокируете.
      </p>
      <p
        ref={noticeRef}
        tabIndex={-1}
        role="status"
        className={cn(
          'text-base outline-none focus-visible:ring-2 focus-visible:ring-foreground',
          notice ? 'font-medium text-foreground' : 'sr-only',
        )}
      >
        {notice}
      </p>

      {pages.isLoading ? (
        <div role="status" aria-busy="true" aria-label="Загружаем участников">
          <Skeleton loading count={2} className="h-20 w-full rounded-xl" containerClassName="gap-3" />
          <span className="sr-only">Загружаем участников…</span>
        </div>
      ) : pages.query.data === undefined ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert title="Не удалось загрузить участников" message={getApiErrorMessage(pages.query.error)} />
          <Button type="button" className={secondaryButtonClassName} onPress={() => void pages.query.refetch()}>
            Повторить
          </Button>
        </div>
      ) : pages.items.length === 0 ? (
        <p className="text-body-large text-zinc-700">Пока никто не записался.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pages.items.map((participation) => (
            <ParticipantRow
              key={participation.id}
              participation={participation}
              canAct
              onRemove={setRemoving}
              onBan={setBanning}
            />
          ))}
        </ul>
      )}

      {isBansLoading ? (
        <div role="status" aria-busy="true" aria-label="Загружаем заблокированных">
          <Skeleton loading className="h-20 w-full rounded-xl" />
          <span className="sr-only">Загружаем заблокированных…</span>
        </div>
      ) : bansQuery.isError ? (
        <ErrorAlert
          title="Не удалось загрузить заблокированных"
          message={getOrganizerErrorMessage(bansQuery.error, 'load')}
        />
      ) : (
        bans.length > 0 && (
          <div className="flex flex-col gap-3">
            <h3 className="text-body-large font-semibold text-foreground">Заблокированные</h3>
            <ul className="flex flex-col gap-3">
              {bans.map((ban) => (
                <BanRow
                  key={ban.user.id}
                  eventId={eventId}
                  ban={ban}
                  onUnbanned={(name) => setNotice(`${name} разблокирован — можно записаться заново.`)}
                />
              ))}
            </ul>
          </div>
        )
      )}

      <RemoveModal
        eventId={eventId}
        participation={removing}
        onClose={() => setRemoving(null)}
        onRemoved={(removed) => setNotice(`${removed.user.name} исключён. Он может записаться заново.`)}
      />
      <BanModal
        eventId={eventId}
        participation={banning}
        onClose={() => setBanning(null)}
        onBanned={(banned) => setNotice(`${banned.user.name} заблокирован на этом мероприятии.`)}
      />
    </section>
  );
};
