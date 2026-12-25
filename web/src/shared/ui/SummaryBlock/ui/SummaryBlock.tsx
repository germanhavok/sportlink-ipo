'use client';

import { cn } from '@/shared/lib/cn';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { ChevronUp, CircleExclamation, Lock, Pencil } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { ReactNode, useId, useState } from 'react';
import { resolveSummaryBlockMode } from '../model/resolveSummaryBlockMode';

export interface ISummaryBlockRow {
  label: string;
  value: ReactNode;
  /** Поле закреплено справочником: рядом со значением замок и подпись. */
  locked?: boolean;
}

export interface ISummaryBlockProps {
  title: string;
  rows: ISummaryBlockRow[];
  /** Название шаблона для подписи «Из шаблона «Футбол»». Без него подписи нет. */
  templateName?: string;
  /** Весь блок задан справочником: замок и подпись вместо кнопки «Изменить». */
  locked?: boolean;
  /** «Изменить» вызывает этот обработчик; важнее раскрытия `children`. */
  onEdit?: () => void;
  /** Редактор блока: по «Изменить» показывается в карточке вместо строк сводки. */
  children?: ReactNode;
  /** Раскрытие под управлением родителя, например чтобы свернуть блок после сохранения. */
  isExpanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  /** Что исправить в блоке: показывается под заголовком и в свёрнутом, и в раскрытом виде. */
  errors?: string[];
  /** Уровень заголовка: внутри шага мастера с заголовком `h2` блоки идут как `h3`. */
  headingLevel?: 'h2' | 'h3';
  className?: string;
}

const LockedCaption = ({ className }: { className?: string }) => (
  <span className={cn('inline-flex items-center gap-1.5 text-base text-zinc-600', className)}>
    <Lock width={18} height={18} aria-hidden="true" className="shrink-0" />
    Задано справочником
  </span>
);

/**
 * Сводка настроек «название — значение» с источником и явной кнопкой «Изменить»:
 * всё заполнено по умолчанию, но видно, что можно поменять, а что закреплено справочником.
 * Редактор остаётся смонтированным при сворачивании, чтобы сохранить введённые данные и цель aria-controls.
 */
export const SummaryBlock = ({
  title,
  rows,
  templateName,
  locked,
  onEdit,
  children,
  isExpanded: controlledExpanded,
  defaultExpanded = false,
  onExpandedChange,
  errors,
  headingLevel = 'h3',
  className,
}: ISummaryBlockProps) => {
  const headingId = useId();
  const contentId = useId();
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded);

  const Heading = headingLevel;
  const mode = resolveSummaryBlockMode({
    locked,
    hasOnEdit: Boolean(onEdit),
    hasChildren: children !== undefined && children !== null && children !== false,
  });
  const isExpanded = mode === 'disclosure' && (controlledExpanded ?? uncontrolledExpanded);

  const toggle = () => {
    const next = !isExpanded;
    setUncontrolledExpanded(next);
    onExpandedChange?.(next);
  };

  return (
    <section aria-labelledby={headingId} className={cn('sl-panel flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-start tablet-sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading id={headingId} className="text-subtitle font-semibold wrap-break-word text-foreground">
            {title}
          </Heading>
          {templateName && <p className="text-base text-zinc-600">Из шаблона «{templateName}»</p>}
          {mode === 'locked' && <LockedCaption />}
        </div>

        {mode === 'callback' && (
          <Button
            type="button"
            aria-label={`Изменить: ${title}`}
            className={cn(secondaryButtonClassName, 'w-full shrink-0 tablet-sm:w-auto')}
            onPress={onEdit}
          >
            <Pencil width={18} height={18} aria-hidden="true" />
            Изменить
          </Button>
        )}

        {mode === 'disclosure' && (
          <Button
            type="button"
            aria-label={`${isExpanded ? 'Свернуть' : 'Изменить'}: ${title}`}
            aria-expanded={isExpanded}
            aria-controls={contentId}
            className={cn(secondaryButtonClassName, 'w-full shrink-0 tablet-sm:w-auto')}
            onPress={toggle}
          >
            {isExpanded ? (
              <ChevronUp width={18} height={18} aria-hidden="true" />
            ) : (
              <Pencil width={18} height={18} aria-hidden="true" />
            )}
            {isExpanded ? 'Свернуть' : 'Изменить'}
          </Button>
        )}
      </div>

      {errors && errors.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-base text-foreground-error">
          {errors.map((error) => (
            <li key={error} className="flex items-start gap-1.5">
              <CircleExclamation width={18} height={18} aria-hidden="true" className="mt-0.75 shrink-0" />
              {error}
            </li>
          ))}
        </ul>
      )}

      {!isExpanded && rows.length > 0 && (
        <dl className="flex flex-col divide-y divide-zinc-200">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0 tablet-sm:grid tablet-sm:grid-cols-2 tablet-sm:gap-4"
            >
              <dt className="text-base text-zinc-600">{row.label}</dt>
              <dd className="flex min-w-0 flex-col gap-0.5 text-body-large font-medium text-foreground">
                <span className="wrap-break-word">{row.value}</span>
                {row.locked && mode !== 'locked' && <LockedCaption className="font-normal" />}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {mode === 'disclosure' && (
        <div id={contentId} role="group" aria-labelledby={headingId} hidden={!isExpanded}>
          {children}
        </div>
      )}
    </section>
  );
};
