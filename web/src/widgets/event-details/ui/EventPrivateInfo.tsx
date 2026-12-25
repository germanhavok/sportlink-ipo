import type { IEventDto } from '@/entities/event';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { cn } from '@/shared/lib/cn';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Lock } from '@gravity-ui/icons';
import { useQuery } from '@tanstack/react-query';
import { Fragment, useId } from 'react';
import { getPrivateInfoView } from '../model/eventDetails';

export interface IEventPrivateInfoProps {
  event: IEventDto;
  /** Момент, от которого зависит показ подсказки. */
  now: Date;
  className?: string;
}

const URL_PATTERN = /(https?:\/\/[^\s]+)/g;
const TRAILING_PUNCTUATION = /[.,;:!?)]+$/;

/** Делает кликабельными только http(s)-ссылки; остальной текст остаётся текстом. */
const renderWithLinks = (text: string) =>
  text.split(URL_PATTERN).map((part, index) => {
    if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>;
    const tail = part.match(TRAILING_PUNCTUATION)?.[0] ?? '';
    const href = tail ? part.slice(0, -tail.length) : part;
    return (
      <Fragment key={index}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-sm font-medium wrap-anywhere underline underline-offset-4 outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus"
        >
          {href}
        </a>
        {tail}
      </Fragment>
    );
  });

/** Блок «Только для участников»: сам текст организатора или подсказка, когда доступ ещё не открыт. */
export const EventPrivateInfo = ({ event, now, className }: IEventPrivateInfoProps) => {
  const titleId = useId();
  const me = useQuery(getMeQueryOptions());
  const view = getPrivateInfoView(event, now, me.data?.id ?? null);
  if (view.kind === 'none') return null;

  // Пока аккаунт не определён, подсказку нельзя отличить от «автор видит блок без текста»: держим место скелетоном.
  if (view.kind === 'hint' && me.isPending) {
    return (
      <div
        className={cn(
          'flex flex-col gap-2 rounded-2xl border border-border bg-surface-secondary p-4 tablet-md:p-5',
          className,
        )}
        role="status"
        aria-busy="true"
        aria-label="Загружаем информацию для участников"
      >
        <div className="flex items-start gap-2">
          <Skeleton loading className="size-5 shrink-0 rounded-md" containerClassName="mt-0.5" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Skeleton loading className="h-7 w-48 max-w-full rounded-lg" />
            <Skeleton loading className="h-6 w-64 max-w-full rounded-lg" />
          </div>
        </div>
        <Skeleton loading className="h-6 w-full rounded-lg" />
      </div>
    );
  }

  const subtitle = event.locationType === 'online' ? 'Ссылка и данные для подключения' : 'Точный адрес, чат и контакты';

  return (
    <section
      className={cn(
        'flex flex-col gap-2 rounded-2xl border border-border bg-surface-secondary p-4 tablet-md:p-5',
        className,
      )}
      aria-labelledby={titleId}
    >
      <div className="flex items-start gap-2">
        <Lock width={20} height={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
        <div className="min-w-0">
          <h3 id={titleId} className="text-lg font-semibold text-foreground">
            Только для участников
          </h3>
          <p className="text-base text-muted">{subtitle}</p>
        </div>
      </div>
      {view.kind === 'shown' ? (
        <p className="text-body-large wrap-break-word whitespace-pre-line text-foreground">
          {renderWithLinks(view.text)}
        </p>
      ) : (
        <p className="text-base text-muted">{view.text}</p>
      )}
    </section>
  );
};
