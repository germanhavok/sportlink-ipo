'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import type { ISportInterest } from '@/shared/api/profile/model/types';
import type { ISport } from '@/shared/api/sports/model/types';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { LEVEL_OPTIONS } from '../model/levels';
import { buildInterestUpdate } from '../model/requests';
import { useSportInterestFormSchema, type ISportInterestFormValues } from '../model/schema';
import { getSportRoleOptions } from '../model/sports';
import { useProfileMutations } from '../model/useProfileMutations';
import { useSectionSave } from '../model/useSectionSave';
import { ProfileSection } from './ProfileSection';

export interface ISportInterestCardProps {
  interest: ISportInterest;
  /** Вид спорта из справочника — для ролей шаблона; может не найтись, если справочник ещё грузится. */
  sport?: ISport;
}

/** Уровень и роли по одному виду спорта; убрать вид из интересов можно только после подтверждения на месте. */
export const SportInterestCard = ({ interest, sport }: ISportInterestCardProps) => {
  const { resolvedSchema } = useSportInterestFormSchema();
  const roleOptions = getSportRoleOptions(sport);
  const availableRoleCodes = roleOptions.map((option) => option.value);
  const form = useForm<ISportInterestFormValues>({
    defaultValues: {
      level: interest.level,
      roleCodes: interest.roleCodes.filter((code) => availableRoleCodes.includes(code)),
    },
    resolver: resolvedSchema,
  });
  const { saveInterest, deleteInterest } = useProfileMutations();
  const sportName = interest.sport.name;

  const section = useSectionSave(form, (values) =>
    saveInterest(
      interest.sport.id,
      buildInterestUpdate(values.level, values.roleCodes, interest.roleCodes, availableRoleCodes),
    ),
  );

  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const remove = async () => {
    setIsRemoving(true);
    setRemoveError(null);
    try {
      // После успеха профиль перечитается, и карточка исчезнет сама.
      await deleteInterest(interest.sport.id);
    } catch (requestError) {
      setRemoveError(getApiErrorMessage(requestError, 'Не удалось убрать вид спорта. Попробуйте ещё раз.'));
      setIsRemoving(false);
    }
  };

  return (
    <ProfileSection
      title={sportName}
      headingLevel="h3"
      onSubmit={section.onSubmit}
      isSubmitting={section.isSubmitting}
      isSaved={section.isSaved}
      error={section.error}
      actions={
        !isConfirmingRemove && (
          <Button type="button" className={secondaryButtonClassName} onPress={() => setIsConfirmingRemove(true)}>
            Убрать из интересов
          </Button>
        )
      }
    >
      <FormSegmented<ISportInterestFormValues>
        name="level"
        control={form.control}
        label={`Ваш уровень в виде «${sportName}»`}
        options={LEVEL_OPTIONS}
      />
      {roleOptions.length > 0 && (
        <FormChoiceChips<ISportInterestFormValues>
          mode="multiple"
          name="roleCodes"
          control={form.control}
          label="Кем играете?"
          description="Можно выбрать несколько — подскажем, где нужен именно такой игрок."
          options={roleOptions}
          maxSelected={5}
        />
      )}

      {isConfirmingRemove && (
        <div role="group" aria-label="Подтверждение" className="flex flex-col gap-3 rounded-xl bg-zinc-100 p-4">
          <p className="text-base text-foreground">
            Убрать «{sportName}» из интересов? Уровень и роли по этому виду спорта тоже удалятся.
          </p>
          {removeError && <ErrorAlert message={removeError} />}
          <div className="flex flex-col gap-3 tablet-sm:flex-row">
            <Button
              type="button"
              className={secondaryButtonClassName}
              isPending={isRemoving}
              onPress={() => void remove()}
            >
              {isRemoving ? 'Убираем…' : `Убрать «${sportName}»`}
            </Button>
            <Button
              type="button"
              className={secondaryButtonClassName}
              aria-disabled={isRemoving || undefined}
              onPress={() => {
                if (!isRemoving) {
                  setIsConfirmingRemove(false);
                  setRemoveError(null);
                }
              }}
            >
              Оставить
            </Button>
          </div>
        </div>
      )}
    </ProfileSection>
  );
};
