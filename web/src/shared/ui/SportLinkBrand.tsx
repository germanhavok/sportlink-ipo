'use client';

import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { HeaderHint } from '@/shared/ui/HeaderHint';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useId } from 'react';

interface ISportLinkBrandProps {
  className?: string;
}

/** Рендерит знак SportLink со ссылкой на главную страницу. */
export const SportLinkBrand = ({ className }: ISportLinkBrandProps) => {
  const hintId = useId();
  return (
    <HeaderHint id={hintId} text="Всё самое главное" align="start">
      <TransitionLink
        href={ERoutesEnum.Home}
        aria-label="SportLink — главная"
        aria-describedby={hintId}
        className={cn('sl-brand', className)}
      >
        <svg viewBox="0 0 24 24" width="23" height="23" fill="none" aria-hidden="true">
          <path
            d="m3 19 5-12 4 7 4-5 5 10M8 7l4 2 4-4"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="3" r="1.7" fill="currentColor" />
        </svg>
        <span>спортлинк</span>
      </TransitionLink>
    </HeaderHint>
  );
};
