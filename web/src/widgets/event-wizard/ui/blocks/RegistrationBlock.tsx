'use client';

import { type IRegistrationMode, REGISTRATION_MODE_LABELS } from '@/entities/event';
import { getEffectiveRegistrationMode, type IEventWizardValues } from '@/features/event-wizard';
import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { LockedField } from './LockedField';
import type { IWizardBlockProps } from './types';

const MODE_OPTIONS: { value: IRegistrationMode; label: string; description: string }[] = [
  { value: 'free', label: REGISTRATION_MODE_LABELS.free, description: 'Человек сразу записан' },
  { value: 'application', label: REGISTRATION_MODE_LABELS.application, description: 'Вы принимаете каждого' },
];

export interface IRegistrationBlockProps extends IWizardBlockProps {
  formats: IActivityFormatMeta[];
}

/** «Запись»: свободная или по заявке (только из допустимых форматом) и вопрос к заявке. */
export const RegistrationBlock = ({ control, values, lockedFields, formats }: IRegistrationBlockProps) => {
  const mode = getEffectiveRegistrationMode(values);
  const allowedModes = formats.find((meta) => meta.format === values.format)?.allowedModes;

  return (
    <div className="flex flex-col gap-6">
      {lockedFields.includes('registrationMode') ? (
        <LockedField label="Как записаться" value={REGISTRATION_MODE_LABELS[mode]} />
      ) : (
        <FormSegmented<IEventWizardValues, IRegistrationMode>
          control={control}
          name="registrationMode"
          label="Как записаться"
          options={MODE_OPTIONS.map((option) => ({
            ...option,
            isDisabled: allowedModes !== undefined && !allowedModes.some((allowed) => allowed === option.value),
          }))}
          description={values.registrationMode === null ? `Сейчас: ${REGISTRATION_MODE_LABELS[mode]}` : undefined}
        />
      )}

      {mode === 'application' && (
        <FormTextInput<IEventWizardValues>
          control={control}
          name="applicationQuestion"
          label="Вопрос к заявке (необязательно)"
          placeholder="Например: как давно играете?"
        />
      )}
    </div>
  );
};
