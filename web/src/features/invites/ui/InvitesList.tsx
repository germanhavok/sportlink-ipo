'use client';

import type { IEvent } from '@/entities/event';
import { getEventInvitesQueryOptions } from '@/shared/api/invites/api/getEventInvites';
import { getInviteErrorMessage } from '@/shared/api/invites/model/errors';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { Skeleton } from '@/shared/ui/Skeleton';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Check, Copy, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { describeInviteTarget, formatInviteKind } from '../model/inviteForm';
import {
  buildInviteAbsoluteUrl,
  formatInviteExpiry,
  formatInviteUsage,
  getInviteStateView,
  type IInvite,
} from '../model/invites';
import { useRevokeInviteModalStore } from '../model/revokeInviteModalStore';
import { useCopyText } from '../model/useCopyText';
import { RevokeInviteModal } from './RevokeInviteModal';

export interface IInvitesListProps {
  event: Pick<IEvent, 'id' | 'teams' | 'roleSlots'>;
  className?: string;
}

const getInviteName = (invite: IInvite) => (invite.label ? `«${invite.label}»` : 'без подписи');

interface IInviteRowProps {
  invite: IInvite;
  event: Pick<IEvent, 'teams' | 'roleSlots'>;
}

const InviteRow = ({ invite, event }: IInviteRowProps) => {
  const timeZone = useBrowserTimeZone();
  const openRevoke = useRevokeInviteModalStore((store) => store.open);
  const { status, copy } = useCopyText();
  const [manualUrl, setManualUrl] = useState<string | null>(null);
  const view = getInviteStateView(invite);
  const isActive = invite.state === 'active';
  const name = getInviteName(invite);
  const target = describeInviteTarget(invite, event);

  const handleCopy = async () => {
    const url = buildInviteAbsoluteUrl(window.location.origin, invite.url);
    setManualUrl((await copy(url)) ? null : url);
  };

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-background p-4">
      <div className="flex flex-col items-start gap-2 tablet-sm:flex-row tablet-sm:items-start tablet-sm:justify-between">
        <p className="min-w-0 text-body-large font-medium wrap-break-word text-foreground">
          {invite.label ?? 'Без подписи'}
        </p>
        <StatusBadge tone={view.tone} icon={view.icon}>
          {view.text}
        </StatusBadge>
      </div>
      <ul className="flex flex-col gap-0.5 text-base text-zinc-700">
        <li>
          {formatInviteKind(invite.maxUses)} · {formatInviteUsage(invite)}
        </li>
        <li>Срок: {timeZone ? formatInviteExpiry(invite) : 'Уточняем время…'}</li>
        {target.length > 0 && <li>{target.join(' · ')}</li>}
      </ul>
      {isActive && (
        <div className="flex flex-col gap-3 tablet-sm:flex-row">
          <Button
            type="button"
            aria-label={`Скопировать ссылку ${name}`}
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            onPress={() => void handleCopy()}
          >
            {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {status === 'copied' ? 'Скопировано' : 'Скопировать'}
          </Button>
          <Button
            type="button"
            aria-label={`Отозвать ссылку ${name}`}
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            onPress={() => openRevoke(invite)}
          >
            <TrashBin aria-hidden="true" />
            Отозвать
          </Button>
        </div>
      )}
      <div role="status" className="text-base break-all text-zinc-700 empty:-mt-3 empty:h-0">
        {status === 'copied' && 'Ссылка скопирована.'}
        {status === 'failed' && manualUrl && `Не удалось скопировать автоматически. Скопируйте вручную: ${manualUrl}`}
      </div>
    </li>
  );
};

/**
 * Ссылки мероприятия: подпись, статус текстом и значком, «использовано N из M», срок, «Скопировать» и «Отозвать».
 * Действующие идут первыми. Окно подтверждения отзыва монтируется здесь же.
 */
export const InvitesList = ({ event, className }: IInvitesListProps) => {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [notice, setNotice] = useState('');
  const invites = useQuery(getEventInvitesQueryOptions(event.id));
  const items = invites.data
    ? [...invites.data].sort((a, b) => Number(b.state === 'active') - Number(a.state === 'active'))
    : [];

  const handleRevoked = (invite: IInvite) => {
    setNotice(`Ссылка ${getInviteName(invite)} отозвана и больше не работает.`);
    // Кнопка, с которой начали, исчезла вместе со ссылкой: фокус возвращаем к заголовку списка,
    // но только после закрытия окна, иначе оно само уведёт фокус на body
    let attempts = 0;
    const focusHeading = () => {
      if (document.querySelector('[role="alertdialog"]') && attempts++ < 60) {
        requestAnimationFrame(focusHeading);
        return;
      }
      headingRef.current?.focus();
    };
    requestAnimationFrame(focusHeading);
  };

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-3', className)}>
      <h3
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        Созданные ссылки
        {invites.isPending ? (
          <Skeleton className="h-5 w-6 rounded-md" containerClassName="ml-2 inline-flex w-6 align-middle" />
        ) : (
          invites.data && <span className="ml-2 font-normal text-zinc-600">{invites.data.length}</span>
        )}
      </h3>
      <p role="status" className="min-h-6 text-base text-zinc-700">
        {notice}
      </p>

      {invites.isPending ? (
        <div role="status" aria-busy="true" aria-label="Загружаем ссылки">
          <Skeleton loading count={2} className="h-28 w-full rounded-xl" containerClassName="gap-3" />
          <span className="sr-only">Загружаем ссылки…</span>
        </div>
      ) : (
        <>
          {invites.isError && (
            <div className="flex flex-col items-start gap-3">
              <ErrorAlert title="Не удалось загрузить ссылки" message={getInviteErrorMessage(invites.error, 'load')} />
              <Button type="button" className={secondaryButtonClassName} onPress={() => void invites.refetch()}>
                Повторить
              </Button>
            </div>
          )}
          {invites.data && items.length === 0 && (
            <p className="text-body-large text-zinc-700">
              Ссылок пока нет. Создайте первую и отправьте её тому, кого хотите позвать.
            </p>
          )}
          {items.length > 0 && (
            <ul className="flex flex-col gap-3">
              {items.map((invite) => (
                <InviteRow key={invite.id} invite={invite} event={event} />
              ))}
            </ul>
          )}
        </>
      )}
      <RevokeInviteModal onRevoked={handleRevoked} />
    </section>
  );
};
