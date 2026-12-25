'use client';

import {
  formatSearchRadius,
  getSearchRadiusOptions,
  TIME_PRESET_HINTS,
  TIME_PRESET_LABELS,
  TIME_PRESETS,
} from '@/entities/profile';
import { LEVEL_OPTIONS } from '@/features/participant-profile/model/levels';
import { CustomTimeRanges } from '@/features/participant-profile/ui/CustomTimeRanges';
import { selectChoice } from '@/shared/lib/selection';
import { ChoiceChip } from '@/shared/ui/ChoiceChip';
import { Button } from '@heroui/react';
import { useId } from 'react';
import { toggleTimePreset, type IFirstVisitDraft, type IQuizLevel, type IQuizStep } from '../model/draft';
import type { IQuizSport } from '../model/sportStep';
import styles from './Quiz.module.css';
import { QuizSports } from './QuizSports';

export interface IQuizQuestionProps {
  step: IQuizStep;
  draft: IFirstVisitDraft;
  sports: IQuizSport[];
  /** id заголовка шага — подпись группы вариантов ответа. */
  titleId: string;
  disabled: boolean;
  onChange: (draft: IFirstVisitDraft) => void;
}

type IAnswerProps = Omit<IQuizQuestionProps, 'step' | 'sports'>;

export const QUESTION_TITLES: Record<IQuizStep, string> = {
  sports: 'Что вам интересно?',
  times: 'Когда удобно?',
  radius: 'Как далеко готовы ехать?',
  level: 'Какой у вас опыт?',
};

/** Пояснение уровней одной строкой, чтобы не повторять описания у каждого вида спорта. */
const LEVEL_HINT = `${LEVEL_OPTIONS.map((option, index) => {
  const label = index === 0 ? option.label : option.label.toLocaleLowerCase('ru');
  return option.description ? `${label} — ${option.description.toLocaleLowerCase('ru')}` : label;
}).join(', ')}.`;

const isQuizLevel = (value: string): value is IQuizLevel =>
  value === 'beginner' || value === 'intermediate' || value === 'advanced';

/** Чипы частей недели и раскрывающийся точный ввод в местном времени пользователя. */
const QuizTimes = ({ draft, titleId, disabled, onChange }: IAnswerProps) => {
  const exactId = useId();
  return (
    <div className={styles.answer}>
      <p className={styles.hint}>Можно выбрать несколько вариантов.</p>
      <div role="group" aria-labelledby={titleId} className={styles.chips}>
        {TIME_PRESETS.map((preset) => (
          <ChoiceChip
            key={preset}
            label={TIME_PRESET_LABELS[preset]}
            description={TIME_PRESET_HINTS[preset]}
            isSelected={draft.timePresets.includes(preset)}
            isDisabled={disabled}
            onChange={(isSelected) => onChange(toggleTimePreset(draft, preset, isSelected))}
          />
        ))}
      </div>
      <Button
        type="button"
        variant="ghost"
        className={styles.textButton}
        aria-expanded={draft.isExactTime}
        aria-controls={draft.isExactTime ? exactId : undefined}
        isDisabled={disabled}
        onPress={() => onChange({ ...draft, isExactTime: !draft.isExactTime })}
      >
        {draft.isExactTime ? 'Скрыть точное время' : 'Указать точно'}
      </Button>
      {draft.isExactTime && (
        <div id={exactId} className={styles.exact}>
          <p className={styles.hint}>Точные интервалы добавятся к выбранным вариантам.</p>
          <CustomTimeRanges
            value={draft.timeRanges}
            disabled={disabled}
            onChange={(timeRanges) => onChange({ ...draft, timeRanges })}
          />
        </div>
      )}
    </div>
  );
};

/** Одиночный выбор расстояния чипами; выбранный вариант нельзя снять, только заменить. */
const QuizRadius = ({ draft, titleId, disabled, onChange }: IAnswerProps) => (
  <div className={styles.answer}>
    <p className={styles.hint}>Считаем от вашего адреса. Онлайн-встречи доступны отовсюду.</p>
    <div role="group" aria-labelledby={titleId} className={styles.chips}>
      {getSearchRadiusOptions().map((km) => (
        <ChoiceChip
          key={km}
          label={formatSearchRadius(km)}
          isSelected={draft.radiusKm === km}
          isDisabled={disabled}
          onChange={(isSelected) =>
            onChange({
              ...draft,
              radiusKm:
                selectChoice(draft.radiusKm === null ? [] : [draft.radiusKm], km, isSelected, {
                  mode: 'single',
                  isRequired: true,
                })[0] ?? null,
            })
          }
        />
      ))}
    </div>
  </div>
);

/** Компактный список «вид спорта → три уровня» в порядке выбора видов. */
const QuizLevels = ({ draft, sports, disabled, onChange }: IAnswerProps & { sports: IQuizSport[] }) => {
  const baseId = useId();
  const byId = new Map(sports.map((sport) => [sport.id, sport]));
  const selected = draft.sportIds.flatMap((id) => {
    const sport = byId.get(id);
    return sport ? [sport] : [];
  });

  return (
    <div className={styles.answer}>
      <p className={styles.hint}>{LEVEL_HINT}</p>
      <div className={styles.levelList}>
        {selected.map((sport) => {
          const current = draft.levels[sport.id];
          const labelId = `${baseId}-${sport.id}`;
          return (
            <div key={sport.id} role="group" aria-labelledby={labelId} className={styles.levelRow}>
              <p id={labelId} className={styles.levelSport}>
                {sport.name}
              </p>
              <div className={styles.chips}>
                {LEVEL_OPTIONS.map((option) => (
                  <ChoiceChip
                    key={option.value}
                    label={option.label}
                    isSelected={current === option.value}
                    isDisabled={disabled}
                    onChange={(isSelected) => {
                      if (!isQuizLevel(option.value)) return;
                      const [level] = selectChoice(current ? [current] : [], option.value, isSelected, {
                        mode: 'single',
                        isRequired: true,
                      });
                      if (level) onChange({ ...draft, levels: { ...draft.levels, [sport.id]: level } });
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Показывает варианты ответа на один вопрос квиза. */
export const QuizQuestion = ({ step, draft, sports, titleId, disabled, onChange }: IQuizQuestionProps) => {
  if (step === 'level')
    return <QuizLevels draft={draft} sports={sports} titleId={titleId} disabled={disabled} onChange={onChange} />;
  if (step === 'times') return <QuizTimes draft={draft} titleId={titleId} disabled={disabled} onChange={onChange} />;
  if (step === 'radius') return <QuizRadius draft={draft} titleId={titleId} disabled={disabled} onChange={onChange} />;
  return <QuizSports draft={draft} sports={sports} titleId={titleId} disabled={disabled} onChange={onChange} />;
};
