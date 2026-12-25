'use client';

import { getPostEventInvitationMutationOptions } from '@/shared/api/candidates/api/postEventInvitation';
import type { ICandidate } from '@/shared/api/candidates/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getEventQueryOptions } from '@/shared/api/events/api/getEvent';
import { cn } from '@/shared/lib/cn';
import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Persons } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { getInvitationErrorState, type IInvitationState } from '../model/invitationState';
import {
  formatMissingGroupTitle,
  formatMissingRole,
  getMissingPlaces,
  type IMissingGroup,
  type IMissingRole,
} from '../model/missingPlaces';
import { CandidatesList, type ICandidatesSearch } from './CandidatesList';

interface ISelectedSearch extends ICandidatesSearch {
  roleSlotId: number | null;
}

const isSameSearch = (a: ISelectedSearch | null, b: ISelectedSearch): boolean =>
  a !== null && a.teamId === b.teamId && a.roleCode === b.roleCode;

export interface IEventCandidatesBlockProps {
  eventId: number;
  className?: string;
}

/**
 * «Кого не хватает» в кабинете (E-WEB4): свободные роли и места по командам, по нажатию — подходящие
 * люди (E3) с «Пригласить». Показывается, пока на мероприятие можно записаться.
 */
export const EventCandidatesBlock = ({ eventId, className }: IEventCandidatesBlockProps) => {
  const titleId = useId();
  const event = useQuery(getEventQueryOptions(eventId));
  const [selected, setSelected] = useState<ISelectedSearch | null>(null);
  const [invitations, setInvitations] = useState<Record<number, IInvitationState>>({});
  const invite = useMutation(getPostEventInvitationMutationOptions(eventId));

  if (event.isPending) {
    // Заглушка по форме блока: заголовок с пояснением и группа ролей, чтобы рамка не прыгала после ответа
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Загружаем состав"
        className={cn('flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-background p-5', className)}
      >
        <div className="flex items-start gap-3">
          <Skeleton circle className="size-6" containerClassName="mt-0.5 size-6 shrink-0" />
          <Skeleton count={2} className="h-6 w-full rounded-lg" containerClassName="w-full gap-2" />
        </div>
        <Skeleton className="h-28 w-full rounded-2xl" />
        <span className="sr-only">Загружаем состав…</span>
      </div>
    );
  }
  if (event.isError) {
    return (
      <section aria-labelledby={titleId} className={cn('flex flex-col items-start gap-3', className)}>
        <h2 id={titleId} className="text-xl font-semibold">
          Кого не хватает
        </h2>
        <ErrorAlert title="Не получилось загрузить состав" message={getApiErrorMessage(event.error)} />
        <Button type="button" className={secondaryButtonClassName} onPress={() => void event.refetch()}>
          Попробовать ещё раз
        </Button>
      </section>
    );
  }
  if (event.data.status !== 'published' || event.data.joinState === 'closed') return null;

  const current = event.data;
  const groups = getMissingPlaces(current);
  const getRoleName = (code: string) =>
    current.roleSlots.find((slot) => slot.code === code)?.name ??
    current.roles.find((role) => role.code === code)?.name ??
    code;

  const sendInvitation = (candidate: ICandidate, search: ISelectedSearch) => {
    const userId = candidate.user.id;
    setInvitations((states) => ({ ...states, [userId]: { status: 'pending' } }));
    invite.mutate(
      {
        userId,
        ...(search.teamId !== null && { teamId: search.teamId }),
        ...(search.roleSlotId !== null && { roleSlotId: search.roleSlotId }),
      },
      {
        onSuccess: () => setInvitations((states) => ({ ...states, [userId]: { status: 'sent' } })),
        onError: (error) => setInvitations((states) => ({ ...states, [userId]: getInvitationErrorState(error) })),
      },
    );
  };

  const shareLink = <ShareEventLink eventId={eventId} />;

  const renderBody = () => {
    if (!current.sport.isAdminDefined) {
      return (
        <div className="flex flex-col items-start gap-3">
          <p className="text-base text-zinc-600">
            Подбор людей работает для видов спорта из справочника — у «{current.sport.name}» пока нет участников с таким
            интересом. Пригласите знакомых по ссылке.
          </p>
          {shareLink}
        </div>
      );
    }
    if (groups.length === 0) {
      return <p className="text-base text-zinc-600">Все места заняты — приглашать пока некого.</p>;
    }
    return (
      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <MissingGroup
            key={group.teamId ?? 'event'}
            group={group}
            selected={selected}
            onSelect={(search) => setSelected((value) => (isSameSearch(value, search) ? null : search))}
            renderCandidates={(search) => (
              <CandidatesList
                eventId={eventId}
                search={search}
                getRoleName={getRoleName}
                invitations={invitations}
                onInvite={(candidate) => sendInvitation(candidate, search)}
                emptyAction={shareLink}
              />
            )}
          />
        ))}
      </div>
    );
  };

  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-background p-5', className)}
    >
      <div className="flex items-start gap-3">
        <Persons aria-hidden="true" width={24} height={24} className="mt-0.5 shrink-0 text-accent" />
        <div>
          <h2 id={titleId} className="text-xl font-semibold">
            Кого не хватает
          </h2>
          <p className="mt-1 text-base text-zinc-600">
            Выберите роль или команду — покажем подходящих людей. Приглашённый получит уведомление и запишется без
            заявки.
          </p>
        </div>
      </div>
      {renderBody()}
    </section>
  );
};

interface IMissingGroupProps {
  group: IMissingGroup;
  selected: ISelectedSearch | null;
  onSelect: (search: ISelectedSearch) => void;
  renderCandidates: (search: ISelectedSearch) => ReactNode;
}

const MissingGroup = ({ group, selected, onSelect, renderCandidates }: IMissingGroupProps) => {
  const headingId = useId();
  const options: { search: ISelectedSearch; label: string }[] =
    group.roles.length > 0
      ? group.roles.map((role: IMissingRole) => ({
          search: { teamId: group.teamId, roleCode: role.code, roleSlotId: role.roleSlotId },
          label: formatMissingRole(role),
        }))
      : [{ search: { teamId: group.teamId, roleCode: null, roleSlotId: null }, label: 'Подобрать людей' }];
  const active = options.find((option) => isSameSearch(selected, option.search));

  return (
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-3 rounded-2xl bg-zinc-50 p-4">
      <h3 id={headingId} className="text-lg font-semibold">
        {formatMissingGroupTitle(group)}
      </h3>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isActive = option === active;
          return (
            <Button
              key={option.search.roleCode ?? 'any'}
              type="button"
              aria-pressed={isActive}
              className={cn(
                secondaryButtonClassName,
                'h-auto min-h-12 px-4 py-2 text-left wrap-break-word',
                isActive && 'bg-accent text-accent-foreground hover:bg-accent-hover',
              )}
              onPress={() => onSelect(option.search)}
            >
              {option.label}
            </Button>
          );
        })}
      </div>
      {active && renderCandidates(active.search)}
    </div>
  );
};

/** Запасной путь, когда подбор пуст: ссылка на страницу мероприятия, которую можно отправить знакомым. */
const ShareEventLink = ({ eventId }: { eventId: number }) => {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const url =
    typeof window === 'undefined' ? getEventRoute(eventId) : `${window.location.origin}${getEventRoute(eventId)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" className={secondaryButtonClassName} onPress={() => void copy()}>
        Скопировать ссылку на мероприятие
      </Button>
      {status === 'copied' && (
        <p role="status" className="text-base text-zinc-600">
          Ссылка скопирована — отправьте её знакомым.
        </p>
      )}
      {status === 'failed' && (
        <p role="status" className="text-base break-all text-zinc-600">
          Скопируйте ссылку вручную: {url}
        </p>
      )}
    </div>
  );
};
