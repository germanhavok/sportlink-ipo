import { cn } from '@/shared/lib/cn';
import type { ReactNode } from 'react';

export interface ICardFact {
  label: string;
  value: ReactNode;
}

interface ICardFactsProps {
  rows: ICardFact[];
  className?: string;
}

/** Выводит характеристики карточки строками с одинаково выровненными подписями и значениями. */
export const CardFacts = ({ rows, className }: ICardFactsProps) => (
  <dl className={cn('sl-card-facts', className)}>
    {rows.map(({ label, value }) => (
      <div key={label} className="sl-card-facts__row">
        <dt>{label}:</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
