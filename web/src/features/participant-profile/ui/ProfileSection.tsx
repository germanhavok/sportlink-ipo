'use client';

import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { CircleCheck } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { FormEvent, ReactNode, useId } from 'react';

export interface IProfileSectionProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => unknown;
  isSubmitting: boolean;
  /** Изменения сохранены и после этого ничего не трогали — показываем «Сохранено». */
  isSaved: boolean;
  error: string | null;
  submitLabel?: string;
  /** Дополнительные действия рядом с «Сохранить» (например, «Убрать из интересов»). */
  actions?: ReactNode;
  headingLevel?: 'h2' | 'h3';
  className?: string;
}

/** Рендерит раздел профиля с независимым сохранением. Сообщение об успехе остаётся до следующего изменения полей. */
export const ProfileSection = ({
  title,
  description,
  children,
  onSubmit,
  isSubmitting,
  isSaved,
  error,
  submitLabel = 'Сохранить',
  actions,
  headingLevel = 'h2',
  className,
}: IProfileSectionProps) => {
  const titleId = useId();
  const Heading = headingLevel;

  return (
    <form
      noValidate
      aria-labelledby={titleId}
      className={cn('sl-panel flex flex-col gap-5', className)}
      onSubmit={(event) => void onSubmit(event)}
    >
      <div className="flex flex-col gap-1">
        <Heading id={titleId} className="text-subtitle font-semibold text-foreground">
          {title}
        </Heading>
        {description && <div className="max-w-prose text-body-large text-zinc-700">{description}</div>}
      </div>

      {children}

      {error && <ErrorAlert title="Не сохранено" message={error} />}

      <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-center">
        <Button
          type="submit"
          className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
          isPending={isSubmitting}
        >
          {isSubmitting ? 'Сохраняем…' : submitLabel}
        </Button>
        <p role="status" className="flex items-center gap-2 text-base text-zinc-700">
          {isSaved && (
            <>
              <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-accent" />
              Сохранено
            </>
          )}
        </p>
        {actions && <div className="flex flex-col gap-3 tablet-sm:ml-auto tablet-sm:flex-row">{actions}</div>}
      </div>
    </form>
  );
};
