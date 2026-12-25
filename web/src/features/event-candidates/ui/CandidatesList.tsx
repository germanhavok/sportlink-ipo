'use client';

import { SKILL_LEVEL_LABELS } from '@/entities/event';
import { getEventCandidatesQueryOptions } from '@/shared/api/candidates/api/getEventCandidates';
import type { ICandidate } from '@/shared/api/candidates/model/types';
import { getApiErrorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Check, CircleCheck } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId, type ReactNode } from 'react';
import { getInvitationButtonView, INVITATION_IDLE, type IInvitationState } from '../model/invitationState';

const MAX_REASONS = 3;

export interface ICandidatesSearch {
  teamId: number | null;
  roleCode: string | null;
}

export interface ICandidatesListProps {
  eventId: number;
  search: ICandidatesSearch;
  /** Подпись роли по коду — из ролей мероприятия. */
  getRoleName: (code: string) => string;
  invitations: Readonly<Record<number, IInvitationState>>;
  onInvite: (candidate: ICandidate) => void;
  /** Что показать, когда подходящих нет: следующий шаг вместо тупика. */
  emptyAction: ReactNode;
}

/** Подходящие люди для выбранной роли или команды с «Пригласить» у каждого. */
export const CandidatesList = ({
  eventId,
  search,
  getRoleName,
  invitations,
  onInvite,
  emptyAction,
}: ICandidatesListProps) => {
  const candidates = useQuery(
    getEventCandidatesQueryOptions(eventId, {
      ...(search.teamId !== null && { teamId: search.teamId }),
      ...(search.roleCode !== null && { roleCode: search.roleCode }),
    }),
  );

  if (candidates.isPending) {
    return (
      <div role="status" aria-busy="true" aria-label="Ищем подходящих людей">
        <Skeleton loading count={2} className="h-40 w-full rounded-2xl" containerClassName="gap-3" />
        <span className="sr-only">Ищем подходящих людей…</span>
      </div>
    );
  }
  if (candidates.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert title="Не получилось подобрать людей" message={getApiErrorMessage(candidates.error)} />
        <Button type="button" className={secondaryButtonClassName} onPress={() => void candidates.refetch()}>
          Попробовать ещё раз
        </Button>
      </div>
    );
  }
  if (candidates.data.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-zinc-100 p-4">
        <p className="text-base text-foreground">Подходящих людей пока нет — пригласите по ссылке.</p>
        {emptyAction}
      </div>
    );
  }

  return (
    <ul aria-label="Подходящие люди" className="flex flex-col gap-3">
      {candidates.data.map((candidate) => (
        <li key={candidate.user.id}>
          <CandidateCard
            candidate={candidate}
            getRoleName={getRoleName}
            state={invitations[candidate.user.id] ?? INVITATION_IDLE}
            onInvite={() => onInvite(candidate)}
          />
        </li>
      ))}
    </ul>
  );
};

interface ICandidateCardProps {
  candidate: ICandidate;
  getRoleName: (code: string) => string;
  state: IInvitationState;
  onInvite: () => void;
}

const CandidateCard = ({ candidate, getRoleName, state, onInvite }: ICandidateCardProps) => {
  const nameId = useId();
  const statusId = useId();
  const view = getInvitationButtonView(state);
  const details = [
    candidate.level ? SKILL_LEVEL_LABELS[candidate.level] : null,
    candidate.roleCodes.length > 0 ? candidate.roleCodes.map(getRoleName).join(', ') : null,
  ].filter((item): item is string => item !== null);

  return (
    <article
      aria-labelledby={nameId}
      className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-background p-4"
    >
      <div>
        <h4 id={nameId} className="text-lg font-semibold wrap-break-word">
          {candidate.user.name}
        </h4>
        {details.length > 0 && <p className="text-base text-zinc-600 wrap-break-word">{details.join(' · ')}</p>}
      </div>

      {candidate.reasons.length > 0 && (
        <ul aria-label="Почему подходит" className="flex flex-wrap gap-2">
          {candidate.reasons.slice(0, MAX_REASONS).map((reason) => (
            <li
              key={reason.code}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-sm text-foreground"
            >
              <Check aria-hidden="true" width={14} height={14} className="shrink-0 text-accent" />
              {reason.text}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col items-start gap-2">
        <Button
          type="button"
          className={cn(
            state.status === 'sent' ? secondaryButtonClassName : primaryButtonClassName,
            'w-full tablet-sm:w-auto',
          )}
          isDisabled={view.isDisabled}
          isPending={view.isPending}
          aria-describedby={view.statusText ? statusId : undefined}
          onPress={onInvite}
        >
          {state.status === 'sent' && <CircleCheck aria-hidden="true" width={18} height={18} />}
          {view.label}
        </Button>
        {view.statusText && (
          <p
            id={statusId}
            role={view.tone === 'error' ? 'alert' : 'status'}
            className={cn('text-base', view.tone === 'error' ? 'text-foreground-error' : 'text-zinc-600')}
          >
            {view.statusText}
          </p>
        )}
      </div>
    </article>
  );
};
