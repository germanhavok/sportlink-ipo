/**
 * Что делает кнопка блока сводки:
 * - `locked` — значения заданы справочником, кнопки нет;
 * - `callback` — «Изменить» вызывает `onEdit` (например, возврат к шагу мастера);
 * - `disclosure` — «Изменить» раскрывает дочерний контент прямо в карточке;
 * - `static` — менять нечего, только сводка.
 */
export type ISummaryBlockMode = 'locked' | 'callback' | 'disclosure' | 'static';

export interface ISummaryBlockModeInput {
  locked?: boolean;
  hasOnEdit: boolean;
  hasChildren: boolean;
}

/** Замок сильнее всего: закреплённое справочником поле нельзя открыть ни одним способом. */
export const resolveSummaryBlockMode = ({
  locked,
  hasOnEdit,
  hasChildren,
}: ISummaryBlockModeInput): ISummaryBlockMode => {
  if (locked) {
    return 'locked';
  }
  if (hasOnEdit) {
    return 'callback';
  }
  if (hasChildren) {
    return 'disclosure';
  }
  return 'static';
};
