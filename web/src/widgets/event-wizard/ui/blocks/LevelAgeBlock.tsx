'use client';

import { SKILL_LEVEL_LABELS } from '@/entities/event';
import {
  EVENT_WIZARD_LIMITS as L,
  formatLevelRangeRu,
  formatRangeRu,
  type IEventWizardValues,
  type ISkillLevel,
} from '@/features/event-wizard';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { FormToggle } from '@/shared/ui/form/ui/FormToggle';
import { ghostButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Xmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { LockedField } from './LockedField';
import { OptionalNumberField } from './OptionalNumberField';
import { SET_OPTIONS, type IWizardBlockProps } from './types';

const LEVELS: readonly ISkillLevel[] = ['beginner', 'intermediate', 'advanced'];
const LEVEL_OPTIONS = LEVELS.map((level) => ({ value: level, label: SKILL_LEVEL_LABELS[level] }));
const YEARS = ['год', 'года', 'лет'] as const;
const YEARS_GENITIVE = { nominative: YEARS, genitive: ['года', 'лет', 'лет'] } as const;

const rank = (level: ISkillLevel) => LEVELS.indexOf(level);

/**
 * «Уровень и возраст»: диапазон «от — до» кнопками, «Подходит новичкам», возрастные ограничения.
 * Выбор «от» выше «до» сдвигает вторую границу, чтобы диапазон не ломался.
 */
export const LevelAgeBlock = ({ control, setValue, values, lockedFields }: IWizardBlockProps) => {
  const isLocked = (field: (typeof lockedFields)[number]) => lockedFields.includes(field);
  const levelLocked = isLocked('levelMin') || isLocked('levelMax');
  const ageLocked = isLocked('minAge') || isLocked('maxAge');
  const hasLevel = values.levelMin !== null || values.levelMax !== null;

  return (
    <div className="flex flex-col gap-6">
      {levelLocked ? (
        <LockedField label="Уровень" value={formatLevelRangeRu(values.levelMin, values.levelMax)} />
      ) : (
        <div className="flex flex-col gap-4">
          <FormSegmented<IEventWizardValues, ISkillLevel>
            control={control}
            name="levelMin"
            label="Уровень от"
            options={LEVEL_OPTIONS}
            onFieldChange={(level) => {
              if (values.levelMax !== null && rank(values.levelMax) < rank(level)) {
                setValue('levelMax', level, SET_OPTIONS);
              }
              return level;
            }}
          />
          <FormSegmented<IEventWizardValues, ISkillLevel>
            control={control}
            name="levelMax"
            label="Уровень до"
            options={LEVEL_OPTIONS}
            onFieldChange={(level) => {
              if (values.levelMin !== null && rank(values.levelMin) > rank(level)) {
                setValue('levelMin', level, SET_OPTIONS);
              }
              return level;
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-base text-zinc-600">
              Сейчас: {formatLevelRangeRu(values.levelMin, values.levelMax)}
            </span>
            {hasLevel && (
              <Button
                type="button"
                className={ghostButtonClassName}
                onPress={() => {
                  setValue('levelMin', null, SET_OPTIONS);
                  setValue('levelMax', null, SET_OPTIONS);
                }}
              >
                <Xmark width={18} height={18} aria-hidden="true" />
                Любой уровень
              </Button>
            )}
          </div>
          {values.format === 'head_to_head' && (
            <p className="text-base text-zinc-600">Для встречи один на один уровень «от» обязателен.</p>
          )}
        </div>
      )}

      <FormToggle<IEventWizardValues> control={control} name="beginnerFriendly" label="Подходит новичкам" />

      {ageLocked ? (
        <LockedField label="Возраст" value={formatRangeRu(values.minAge, values.maxAge, YEARS_GENITIVE, 'Любой')} />
      ) : (
        <div className="grid gap-5 tablet-sm:grid-cols-2">
          <OptionalNumberField
            control={control}
            name="minAge"
            label="Возраст от"
            min={L.ageMin}
            max={L.ageMax}
            initial={16}
            unit={YEARS}
            emptyLabel="Любой"
          />
          <OptionalNumberField
            control={control}
            name="maxAge"
            label="Возраст до"
            min={L.ageMin}
            max={L.ageMax}
            initial={60}
            unit={YEARS}
            emptyLabel="Любой"
          />
        </div>
      )}
    </div>
  );
};
