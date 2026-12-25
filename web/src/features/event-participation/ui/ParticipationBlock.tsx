'use client';

import { isTeamSelectionAvailable, type ITeamSelection, type ITeamsEvent } from '@/entities/event/model/teamOptions';
import { useAuthModalStore } from '@/features/auth-modal';
import { useSportLevelQuestion } from '@/features/sport-level-question';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { cn } from '@/shared/lib/cn';
import { getMyEventRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { applicationFormInitialValues, applicationFormSchema, buildJoinPayload } from '../model/applicationSchema';
import { isBannedJoinError } from '../model/errors';
import { getParticipationView } from '../model/getParticipationView';
import type { IJoinPayload, IParticipationAction, IParticipationEvent, IParticipationTone } from '../model/types';
import { useJoinEvent, useLeaveEvent } from '../model/useParticipationMutations';
import { ApplicationModal } from './ApplicationModal';
import { ConfirmCancelDialog } from './ConfirmCancelDialog';
import { FirstTimeOptions } from './FirstTimeOptions';
import { TeamSelection } from './TeamSelection';

export interface IParticipationBlockProps {
  event: IParticipationEvent & ITeamsEvent & { sport: { id: number; name: string; isAdminDefined: boolean } };
  /** Момент сравнения со временем мероприятия. */
  now?: Date;
  /** Перед записью: `false` останавливает запись (вопрос уровня, E-WEB6). По умолчанию — вопрос уровня по виду спорта. */
  beforeJoin?: () => Promise<boolean>;
  /** Вызывается перед открытием окна входа, например чтобы закрыть боковую панель. */
  onBeforeLogin?: () => void;
  /** Путь возврата после входа. */
  returnTo?: string;
  className?: string;
}

const TONE_CLASSES: Record<IParticipationTone, string> = {
  neutral: 'border-zinc-300 bg-zinc-500/5',
  success: 'border-success bg-success/10',
  warning: 'border-warning bg-warning/10',
  danger: 'border-danger bg-danger/10',
};

const isStateChangeError = (cause: unknown) => [403, 404, 409].includes(getApiErrorStatus(cause) ?? 0);

type IDialog = 'apply' | 'join' | 'cancel' | 'withdraw' | 'leave_waitlist' | null;

/**
 * Рендерит состояние записи, выбор команды и роли. Необязательные отметки отправляет и при свободной записи,
 * и с заявкой; сохраняет при ошибке, сбрасывает после успеха и при смене мероприятия.
 */
export const ParticipationBlock = ({
  event,
  now,
  beforeJoin: beforeJoinProp,
  onBeforeLogin,
  returnTo,
  className,
}: IParticipationBlockProps) => {
  const me = useQuery(getMeQueryOptions());
  const openLogin = useAuthModalStore((store) => store.openWithReturn);
  const [selection, setSelection] = useState<ITeamSelection>({});
  const level = useSportLevelQuestion(event, selection.roleSlotId !== undefined);
  const join = useJoinEvent(event.id);
  const leave = useLeaveEvent(event.id);
  const [dialog, setDialog] = useState<IDialog>(null);
  const [deniedJoin, setDeniedJoin] = useState<{ event: IParticipationBlockProps['event']; userId: number } | null>(
    null,
  );
  const [error, setError] = useState<string>();
  const [isChecking, setIsChecking] = useState(false);
  const welcome = useForm({
    defaultValues: applicationFormInitialValues,
    resolver: zodResolver(applicationFormSchema),
  });
  const { reset } = welcome;

  useEffect(() => reset(applicationFormInitialValues), [event.id, reset]);

  const moment = useMemo(() => now ?? new Date(), [now]);
  const viewer = me.data ? { id: me.data.id, role: me.data.role } : null;
  const view = getParticipationView(event, viewer, {
    isBanned: deniedJoin?.event === event && deniedJoin.userId === viewer?.id,
    now: moment,
  });
  const beforeJoin = beforeJoinProp ?? level.beforeJoin;
  const isBusy = join.isPending || leave.isPending || isChecking;
  const canJoin = view.primaryAction?.kind === 'join' || view.primaryAction?.kind === 'apply';
  const selectionAvailable = isTeamSelectionAvailable(event, selection);

  const submitJoin = (payload: IJoinPayload) => {
    if (!selectionAvailable) {
      setError('В выбранной команде или роли больше нет мест. Выберите другой вариант.');
      return;
    }
    setError(undefined);
    join.mutate(
      { ...payload, ...buildJoinPayload(welcome.getValues()), ...selection },
      {
        onSuccess: () => {
          setDialog(null);
          reset(applicationFormInitialValues);
        },
        onError: (cause) => {
          if (isBannedJoinError(cause) && viewer) setDeniedJoin({ event, userId: viewer.id });
          setError(getApiErrorMessage(cause));
          if (isStateChangeError(cause)) setDialog(null);
        },
      },
    );
  };

  const startJoin = async (kind: 'join' | 'apply') => {
    setError(undefined);
    setIsChecking(true);
    const proceed = await beforeJoin().catch(() => true);
    setIsChecking(false);
    if (!proceed) return;
    if (kind === 'apply' || event.applicationQuestion?.trim()) setDialog('apply');
    else submitJoin({});
  };

  const confirmLeave = () => {
    setError(undefined);
    leave.mutate(undefined, {
      onSuccess: () => setDialog(null),
      onError: (cause) => {
        setError(getApiErrorMessage(cause));
        if (isStateChangeError(cause)) setDialog(null);
      },
    });
  };

  const handleAction = (action: IParticipationAction) => {
    switch (action.kind) {
      case 'login':
        onBeforeLogin?.();
        openLogin(returnTo ?? `/events/${event.id}`);
        return;
      case 'join':
        void startJoin('join');
        return;
      case 'apply':
        void startJoin('apply');
        return;
      case 'cancel':
        setDialog(view.state === 'waitlisted' ? 'leave_waitlist' : 'cancel');
        return;
      case 'withdraw':
        setDialog('withdraw');
        return;
      case 'cabinet':
        return;
    }
  };

  const renderAction = (action: IParticipationAction, primary: boolean) => {
    const buttonClassName = primary ? primaryButtonClassName : secondaryButtonClassName;
    if (action.kind === 'cabinet') {
      return (
        <TransitionLink key={action.kind} href={getMyEventRoute(event.id)} className={cn(buttonClassName, 'w-full')}>
          {action.label}
        </TransitionLink>
      );
    }
    return (
      <Button
        key={action.kind}
        className={cn(buttonClassName, 'w-full')}
        isPending={isBusy && primary}
        isDisabled={isBusy || ((action.kind === 'join' || action.kind === 'apply') && !selectionAvailable)}
        onPress={() => handleAction(action)}
      >
        {action.label}
      </Button>
    );
  };

  if (me.isError) {
    return (
      <section aria-label="Запись" className={cn('flex flex-col items-start gap-3 rounded-xl border-2 p-5', className)}>
        <ErrorAlert message={getApiErrorMessage(me.error)} />
        <Button className={secondaryButtonClassName} onPress={() => void me.refetch()}>
          Повторить
        </Button>
      </section>
    );
  }

  if (me.isPending) {
    return (
      <section
        aria-label="Запись"
        aria-busy="true"
        className={cn('flex flex-col gap-4 rounded-xl border-2 border-zinc-200 p-5', className)}
      >
        <p role="status" className="sr-only">
          Проверяем аккаунт…
        </p>
        <div className="flex flex-col gap-1.5">
          <Skeleton loading className="h-7 w-2/3 rounded-lg" containerClassName="w-full" />
          <Skeleton loading className="h-6 w-full rounded-lg" containerClassName="w-full" />
        </div>
        <Skeleton loading className="h-13 w-full rounded-[15px]" containerClassName="w-full" />
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`participation-${event.id}-title`}
      className={cn('flex flex-col gap-4 rounded-xl border-2 p-5', TONE_CLASSES[view.tone], className)}
    >
      <div className="flex flex-col gap-1.5">
        <h2 id={`participation-${event.id}-title`} aria-live="polite" className="text-xl font-semibold wrap-break-word">
          {view.title}
        </h2>
        {view.description && <p className="text-base wrap-break-word text-zinc-700">{view.description}</p>}
      </div>

      {error && <ErrorAlert message={error} />}

      {canJoin && <FirstTimeOptions control={welcome.control} isDisabled={isBusy} />}
      {canJoin && <TeamSelection event={event} value={selection} onChange={setSelection} isDisabled={isBusy} />}
      {canJoin && !selectionAvailable && (
        <p role="status" className="text-base text-zinc-700">
          Выберите свободную команду и роль, если для неё зарезервированы места
          {event.format === 'team' ? ' или соберите свою команду ниже' : ''}.
        </p>
      )}

      {(view.primaryAction || view.secondaryAction) && (
        <div className="flex flex-col gap-3 tablet-sm:flex-row">
          {view.primaryAction && renderAction(view.primaryAction, true)}
          {view.secondaryAction && renderAction(view.secondaryAction, false)}
        </div>
      )}

      <ApplicationModal
        isOpen={dialog === 'apply'}
        onOpenChange={(open) => !open && setDialog(null)}
        mode={view.primaryAction?.kind === 'apply' ? 'apply' : 'join'}
        question={event.applicationQuestion}
        isPending={join.isPending}
        errorMessage={error}
        onSubmit={submitJoin}
      />
      <ConfirmCancelDialog
        isOpen={dialog === 'cancel' || dialog === 'withdraw' || dialog === 'leave_waitlist'}
        onOpenChange={(open) => !open && setDialog(null)}
        kind={dialog === 'withdraw' ? 'withdraw' : dialog === 'leave_waitlist' ? 'leave_waitlist' : 'cancel'}
        isPending={leave.isPending}
        errorMessage={error}
        onConfirm={confirmLeave}
      />
    </section>
  );
};
