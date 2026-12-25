'use client';

import { getParticipationStatusView } from '@/entities/event';
import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import type { IInviteParticipation } from '@/shared/api/invites/model/types';
import { cn } from '@/shared/lib/cn';
import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { ERoutesEnum, getEventRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Button } from '@heroui/react';
import { useMutationState, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buildInviteRegisterPath, buildInviteReturnPath, getInviteView, type IInvitePreview } from '../model/invites';
import { AcceptInviteButton } from './AcceptInviteButton';

export interface IInviteAcceptSectionProps {
  token: string;
  preview: IInvitePreview;
  className?: string;
}

interface IAcceptFailure {
  message: string;
  status: number | undefined;
}

type ITone = 'neutral' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<ITone, string> = {
  neutral: 'border-zinc-300 bg-zinc-500/5',
  success: 'border-success bg-success/10',
  warning: 'border-warning bg-warning/10',
  danger: 'border-danger bg-danger/10',
};

/** Пауза, чтобы успеть прочитать «Вы записаны», прежде чем страница сама перейдёт к мероприятию. */
const REDIRECT_DELAY_MS = 4000;

/** Сервер отвечает 409 «Вы уже записаны…», когда участие уже есть: это не ошибка, а итог. */
const isAlreadyJoined = (failure: IAcceptFailure | null) =>
  failure?.status === 409 && /уже записан/i.test(failure.message);

/** Повторить имеет смысл только при сбое сети и ошибке сервера; 401/403/404/409 от повтора не изменятся. */
const isRetryableFailure = (failure: IAcceptFailure) => failure.status === undefined || failure.status >= 500;

/**
 * Нижняя часть страницы приглашения: что делать зрителю. Гость — войти или зарегистрироваться с возвратом сюда,
 * организация и администратор — понятный отказ, участник — «Принять приглашение», затем «Вы записаны»
 * и автоматический переход на страницу мероприятия.
 */
export const InviteAcceptSection = ({ token, preview, className }: IInviteAcceptSectionProps) => {
  const me = useQuery(getMeQueryOptions());
  const openLogin = useAuthModalStore((store) => store.openWithReturn);
  const router = useTransitionRouter();
  // Результат берём из кэша мутаций, а не из useState: страница может перемонтироваться (возврат из окна входа
  // переходит на тот же адрес), и «Вы записаны» не должно пропасть вместе с локальным состоянием.
  const acceptedResult =
    useMutationState({
      filters: { mutationKey: [EMutationEnum.AcceptInvite, token], status: 'success' },
      select: (mutation) => ({
        participation: mutation.state.data as IInviteParticipation,
        at: mutation.state.submittedAt,
      }),
    }).at(-1) ?? null;
  const accepted = acceptedResult?.participation ?? null;
  const [failure, setFailure] = useState<IAcceptFailure | null>(null);
  const [mountedAt] = useState(() => Date.now());
  // Переходим к мероприятию только если принятие произошло на этом показе страницы: при возврате «Назад» автопереход не нужен
  const isFreshAccept = acceptedResult !== null && acceptedResult.at >= mountedAt;
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const eventId = preview.event.id;
  const eventHref = getEventRoute(eventId);
  const isEventOpen = preview.event.status === 'published';

  useEffect(() => {
    if (!isFreshAccept) return;
    const timer = setTimeout(() => router.replace(eventHref), REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isFreshAccept, eventHref, router]);

  // Кнопка исчезает вместе с нажатием, фокус упал бы на body: переносим его на заголовок результата
  useEffect(() => {
    if (accepted || failure) resultHeadingRef.current?.focus();
  }, [accepted, failure]);

  const eventLink = (primary: boolean) => (
    <TransitionLink
      href={eventHref}
      className={cn(primary ? primaryButtonClassName : secondaryButtonClassName, 'w-full tablet-sm:w-fit')}
    >
      К мероприятию
    </TransitionLink>
  );

  const frame = (tone: ITone, children: ReactNode) => (
    <section
      aria-label="Принятие приглашения"
      className={cn('flex flex-col gap-4 rounded-xl border-2 p-5', TONE_CLASSES[tone], className)}
    >
      {children}
    </section>
  );

  const fallbackActions = (
    <div className="flex flex-col gap-3 tablet-sm:flex-row">
      {isEventOpen && eventLink(true)}
      <TransitionLink
        href={ERoutesEnum.Events}
        className={cn(isEventOpen ? secondaryButtonClassName : primaryButtonClassName, 'w-full tablet-sm:w-fit')}
      >
        Все мероприятия
      </TransitionLink>
    </div>
  );

  if (accepted) {
    const status = getParticipationStatusView(accepted);
    const StatusIcon = status.icon;
    return frame(
      status.tone,
      <>
        <div className="flex flex-col gap-1.5" role="status">
          <h2
            ref={resultHeadingRef}
            tabIndex={-1}
            className="flex items-start gap-3 text-xl font-semibold wrap-break-word focus:outline-none"
          >
            <StatusIcon width={26} height={26} aria-hidden="true" className="mt-0.5 shrink-0" />
            {status.text}
          </h2>
          {isFreshAccept && <p className="text-base text-zinc-700">Открываем страницу мероприятия…</p>}
        </div>
        <div className="flex flex-col gap-3 tablet-sm:flex-row">{eventLink(true)}</div>
      </>,
    );
  }

  // Недействительность ссылки от зрителя не зависит: причину показываем сразу, в том числе в серверном HTML
  const publicView = getInviteView(preview, null);
  if (publicView.kind === 'invalid' && !failure) {
    return frame(
      publicView.tone,
      <>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl font-semibold wrap-break-word">{publicView.title}</h2>
          <p className="text-base wrap-break-word text-zinc-700">{publicView.message}</p>
        </div>
        {fallbackActions}
      </>,
    );
  }

  if (me.isError) {
    return frame(
      'neutral',
      <>
        <ErrorAlert message={getApiErrorMessage(me.error)} />
        <Button
          type="button"
          className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-fit')}
          onPress={() => void me.refetch()}
        >
          Повторить
        </Button>
      </>,
    );
  }

  if (me.isPending) {
    // Заглушка по форме итогового блока: заголовок, пояснение и кнопка, чтобы рамка не прыгала после ответа
    return frame(
      'neutral',
      <div className="flex flex-col gap-4" role="status" aria-label="Проверяем аккаунт">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-7 w-2/3 rounded-lg" />
          <Skeleton className="h-6 w-full rounded-lg" />
        </div>
        <Skeleton containerClassName="w-full tablet-sm:w-56" className="h-13 w-full rounded-(--sl-radius-control)" />
        <span className="sr-only">Проверяем аккаунт…</span>
      </div>,
    );
  }

  const view = getInviteView(preview, me.data ? { id: me.data.id, role: me.data.role } : null);
  const alreadyJoined = isAlreadyJoined(failure);
  const needsLogin = failure?.status === 401;
  const isBlocked = failure !== null && !alreadyJoined && !isRetryableFailure(failure);
  const kind = needsLogin ? 'login' : view.kind;

  const loginActions = (
    <div className="flex flex-col gap-3 tablet-sm:flex-row">
      <Button
        type="button"
        className={cn(primaryButtonClassName, 'w-full tablet-sm:w-fit')}
        onPress={() => {
          setFailure(null);
          openLogin(buildInviteReturnPath(token));
        }}
      >
        Войти
      </Button>
      <TransitionLink
        href={buildInviteRegisterPath(token)}
        className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-fit')}
      >
        Зарегистрироваться
      </TransitionLink>
    </div>
  );

  const renderActions = () => {
    if (kind === 'login') return loginActions;
    if (isBlocked) return fallbackActions;
    if (kind === 'accept') {
      return (
        <AcceptInviteButton
          token={token}
          onStart={() => setFailure(null)}
          onFailed={(message, status) => setFailure({ message, status })}
        />
      );
    }
    return fallbackActions;
  };

  // Ошибка принятия сама объясняет, что случилось: описание вида («нажмите...») и обновлённая причина не дублируются
  const title = needsLogin
    ? 'Войдите, чтобы принять приглашение'
    : alreadyJoined
      ? 'Вы уже записаны'
      : isBlocked
        ? 'Не получилось принять приглашение'
        : view.title;

  return frame(
    alreadyJoined ? 'success' : isBlocked ? 'danger' : view.tone,
    <>
      <div className="flex flex-col gap-1.5">
        <h2 ref={resultHeadingRef} tabIndex={-1} className="text-xl font-semibold wrap-break-word focus:outline-none">
          {title}
        </h2>
        {alreadyJoined && (
          <p className="text-base wrap-break-word text-zinc-700">Вы уже записаны на это мероприятие.</p>
        )}
        {!isBlocked && !alreadyJoined && <p className="text-base wrap-break-word text-zinc-700">{view.message}</p>}
      </div>
      {failure && !alreadyJoined && <ErrorAlert message={failure.message} />}
      {renderActions()}
    </>,
  );
};
