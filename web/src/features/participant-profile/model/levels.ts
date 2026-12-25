import { SKILL_LEVEL_LABELS } from '@/entities/event';
import type { IChoiceOption } from '@/shared/ui/form/model/types';

/** Кнопки «Ваш уровень в …?» с подсказкой, чем уровни отличаются. */
export const LEVEL_OPTIONS: IChoiceOption[] = [
  { value: 'beginner', label: SKILL_LEVEL_LABELS.beginner, description: 'Только начинаю' },
  { value: 'intermediate', label: SKILL_LEVEL_LABELS.intermediate, description: 'Занимаюсь время от времени' },
  { value: 'advanced', label: SKILL_LEVEL_LABELS.advanced, description: 'Занимаюсь давно и регулярно' },
];
