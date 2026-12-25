import { ReactNode } from 'react';
import { FieldPath, FieldPathValue, FieldValues, UseControllerProps } from 'react-hook-form';

/**
 * Пути полей, которые компонент читает как `TRead` и в которые пишет `TWrite`.
 * `FieldPathByValue` проверяет только чтение: без второй проверки `null` попал бы в поле типа `string`.
 */
export type IFieldPathAccepting<V extends FieldValues, TWrite, TRead = TWrite> = {
  [P in FieldPath<V>]: FieldPathValue<V, P> extends TRead | undefined
    ? [TWrite] extends [FieldPathValue<V, P>]
      ? P
      : never
    : never;
}[FieldPath<V>];

/** `T` — что компонент пишет в поле, `TRead` — что умеет прочитать (по умолчанию то же). */
export interface IFormField<V extends FieldValues, T, TRead = T> extends Pick<
  UseControllerProps<V>,
  'control' | 'defaultValue' | 'disabled' | 'name' | 'shouldUnregister'
> {
  name: IFieldPathAccepting<V, T, TRead>;
  onFieldChange?(value: T): T | undefined;
  /** Значение или варианты поля ещё грузятся: вместо поля показывается скелетон. */
  isLoading?: boolean;
}

/** Вариант для полей выбора: `value` уходит в значение формы, `label` — видимая подпись. */
export interface IChoiceOption {
  value: string;
  label: string;
  icon?: ReactNode;
  description?: string;
  isDisabled?: boolean;
}
