'use client';

import type { IEvent } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { StatusBadge } from '@/shared/ui/StatusBadge';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ArrowShapeTurnUpRight, Check, Copy, Plus } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { describeInviteTarget, formatInviteKind } from '../model/inviteForm';
import { buildInviteAbsoluteUrl, formatInviteExpiry, type IInvite } from '../model/invites';
import { useCopyText } from '../model/useCopyText';

const subscribeNothing = () => () => undefined;
const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

export interface IInviteCreatedPanelProps {
  invite: IInvite;
  event: Pick<IEvent, 'title' | 'teams' | 'roleSlots'>;
  /** Вернуться к форме за следующей ссылкой. */
  onCreateAnother: () => void;
  className?: string;
}

/** Готовая ссылка: поле для ручного копирования, «Скопировать», «Поделиться» (если браузер умеет) и сводка условий. */
export const InviteCreatedPanel = ({ invite, event, onCreateAnother, className }: IInviteCreatedPanelProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const { status, copy } = useCopyText();
  const [shareFailed, setShareFailed] = useState(false);
  // На сервере и при гидратации кнопки «Поделиться» нет, чтобы разметка совпала
  const isShareAvailable = useSyncExternalStore(subscribeNothing, canShare, () => false);
  const url = buildInviteAbsoluteUrl(window.location.origin, invite.url);
  const summary = [
    formatInviteKind(invite.maxUses),
    formatInviteExpiry(invite),
    ...describeInviteTarget(invite, event),
  ].join(' · ');

  const handleCopy = async () => {
    const ok = await copy(url);
    if (!ok) inputRef.current?.select();
  };

  const handleShare = async () => {
    setShareFailed(false);
    try {
      await navigator.share({ title: event.title, text: `Приглашение: ${event.title}`, url });
    } catch (error) {
      // Закрытое окно «Поделиться» — не ошибка
      if (!(error instanceof DOMException && error.name === 'AbortError')) setShareFailed(true);
    }
  };

  return (
    <div
      className={cn('flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 tablet-sm:p-5', className)}
    >
      <div className="flex flex-col items-start gap-2">
        <StatusBadge tone="success">Ссылка готова</StatusBadge>
        <p className="text-base wrap-break-word text-zinc-700">
          {invite.label ? `Для: ${invite.label}. ` : ''}
          {summary}
        </p>
      </div>

      <TextField isReadOnly name="invite-link" className="flex flex-col gap-1.5">
        <Label>Ссылка-приглашение</Label>
        <Input
          ref={inputRef}
          value={url}
          readOnly
          onFocus={(event) => event.currentTarget.select()}
          className="min-h-12 text-base"
        />
      </TextField>

      <div className="flex flex-col gap-3 tablet-sm:flex-row">
        <Button
          type="button"
          className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
          onPress={() => void handleCopy()}
        >
          {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {status === 'copied' ? 'Скопировано' : 'Скопировать'}
        </Button>
        {isShareAvailable && (
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            onPress={() => void handleShare()}
          >
            <ArrowShapeTurnUpRight aria-hidden="true" />
            Поделиться
          </Button>
        )}
      </div>

      <p role="status" className="min-h-6 text-base text-zinc-700">
        {status === 'copied' && 'Ссылка скопирована. Отправьте её тому, кого приглашаете.'}
        {status === 'failed' && 'Не удалось скопировать автоматически. Выделите ссылку выше и скопируйте вручную.'}
        {shareFailed && 'Не удалось открыть «Поделиться». Скопируйте ссылку и отправьте её сами.'}
      </p>

      <Button
        type="button"
        className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-fit')}
        onPress={onCreateAnother}
      >
        <Plus aria-hidden="true" />
        Создать ещё одну ссылку
      </Button>
    </div>
  );
};
