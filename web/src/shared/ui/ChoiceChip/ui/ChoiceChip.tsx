'use client';

import { cn } from '@/shared/lib/cn';
import { Check } from '@gravity-ui/icons';
import { ToggleButton } from '@heroui/react';
import styles from './ChoiceChip.module.css';

export interface IChoiceChipProps {
  /** Подпись чипа — она же доступное имя кнопки. */
  label: string;
  /** Уточнение второй строкой, например «пн–пт, 6:00–12:00». */
  description?: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  isDisabled?: boolean;
  className?: string;
}

/**
 * Рендерит компактный чип выбора высотой не меньше 48px. Это кнопка-переключатель (`aria-pressed`):
 * одиночный или множественный выбор задаёт вызывающий код через `selectChoice`.
 * У выбранного чипа есть галочка, поэтому состояние понятно и без цвета.
 */
export const ChoiceChip = ({ label, description, isSelected, onChange, isDisabled, className }: IChoiceChipProps) => (
  <ToggleButton
    isSelected={isSelected}
    onChange={onChange}
    isDisabled={isDisabled}
    className={cn(styles.chip, className)}
  >
    {isSelected && <Check aria-hidden="true" />}
    <span className={styles.copy}>
      <span>{label}</span>
      {description && <span className={styles.description}>{description}</span>}
    </span>
  </ToggleButton>
);
