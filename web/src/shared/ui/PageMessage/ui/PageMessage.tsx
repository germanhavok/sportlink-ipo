import { cn } from '@/shared/lib/cn';
import { PropsWithChildren, ReactNode } from 'react';

export interface IPageMessageProps extends PropsWithChildren {
  title: string;
  description: ReactNode;
  /** Уровень заголовка: `h1`, если сообщение — единственное содержимое страницы. */
  headingLevel?: 'h1' | 'h2';
  className?: string;
}

/**
 * Размер заголовка по ступени шкалы контракта: `h1` — заголовок страницы, `h2` — заголовок секции.
 * Классы целиком, без `cn()`: tailwind-merge принимает кастомные `text-title`/`text-heading` за цвет и выбрасывает их.
 */
const headingClassNames = {
  h1: 'text-title font-semibold text-foreground',
  h2: 'text-heading font-semibold text-foreground',
} as const;

/**
 * Понятное состояние страницы вместо контента: «войдите», «нет доступа», «не найдено».
 * В `children` — действия (кнопки, ссылки).
 */
export const PageMessage = ({ title, description, headingLevel = 'h1', className, children }: IPageMessageProps) => {
  const Heading = headingLevel;

  return (
    <section className={cn('sl-panel flex flex-col items-start gap-4', className)}>
      <Heading className={headingClassNames[headingLevel]}>{title}</Heading>
      <div className="max-w-prose text-body-large text-muted">{description}</div>
      {children && <div className="flex w-full flex-col gap-3 tablet-md:w-auto tablet-md:flex-row">{children}</div>}
    </section>
  );
};
