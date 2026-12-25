'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { ReactNode, useId } from 'react';

interface ISportSectionProps {
  title: string;
  allHref: string;
  allLabel: string;
  children: ReactNode;
}

/** Блок страницы вида спорта: заголовок, ссылка на полный список и содержимое. */
export const SportSection = ({ title, allHref, allLabel, children }: ISportSectionProps) => {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id={headingId} className="text-subtitle font-semibold text-foreground">
          {title}
        </h2>
        <TransitionLink
          href={allHref}
          className="inline-flex w-fit items-center gap-2 text-base font-medium text-foreground underline-offset-4 hover:underline"
        >
          {allLabel}
          <ArrowRight width={18} height={18} aria-hidden="true" />
        </TransitionLink>
      </div>
      {children}
    </section>
  );
};

export const SportSectionSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-busy="true" aria-label={label}>
    <Skeleton loading count={3} containerClassName="gap-3" className="h-20 w-full rounded-xl" />
  </div>
);

interface ISportSectionErrorProps {
  title: string;
  error: unknown;
  onRetry: () => void;
}

export const SportSectionError = ({ title, error, onRetry }: ISportSectionErrorProps) => (
  <div className="flex flex-col items-start gap-4">
    <ErrorAlert title={title} message={getApiErrorMessage(error)} />
    <Button type="button" className={secondaryButtonClassName} onPress={onRetry}>
      Попробовать ещё раз
    </Button>
  </div>
);

export const SportSectionEmpty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-xl bg-background p-5 text-body-large text-zinc-700">{children}</p>
);
