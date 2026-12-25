'use client';

import { cn } from '@/shared/lib/cn';
import { Check } from '@gravity-ui/icons';
import { ToggleButton } from '@heroui/react';
import type { ReactNode } from 'react';
import styles from './ChoiceCard.module.css';

export interface IChoiceCardProps {
  /** Название варианта — оно же доступное имя кнопки. */
  label: string;
  /** Короткое пояснение под названием. */
  description?: string;
  /** Декоративный символ слева; для чтения с экрана скрыт. */
  icon?: ReactNode;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  isDisabled?: boolean;
  className?: string;
}

/**
 * Рендерит крупную карточку выбора с галочкой. Это кнопка-переключатель (`aria-pressed`):
 * несколько карточек в группе с подписью дают мультивыбор, логику набора даёт `selectChoice`.
 * Выбор показан не только цветом — рамкой и галочкой, — поэтому карточка читается во всех темах.
 */
export const ChoiceCard = ({
  label,
  description,
  icon,
  isSelected,
  onChange,
  isDisabled,
  className,
}: IChoiceCardProps) => (
  <ToggleButton
    isSelected={isSelected}
    onChange={onChange}
    isDisabled={isDisabled}
    className={cn(styles.card, className)}
  >
    {icon && (
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
    )}
    <span className={styles.copy}>
      <span>{label}</span>
      {description && <span className={styles.description}>{description}</span>}
    </span>
    <span className={styles.check} aria-hidden="true">
      {isSelected && <Check />}
    </span>
  </ToggleButton>
);
