'use client';

import { getApiErrorMessage } from '@/shared/api/errors';
import type { IProfile } from '@/shared/api/profile/model/types';
import { Checkbox, Label } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import { buildReminderUpdate } from '../model/requests';
import { reminderFormSchema, type IReminderFormValues } from '../model/schema';
import { useProfileMutations } from '../model/useProfileMutations';
import { ProfileSection } from './ProfileSection';

export interface IReminderSectionProps {
  profile: IProfile;
}

/**
 * Рендерит независимые настройки напоминаний. Принимает сохранённые значения из ответа сервера,
 * синхронизирует нетронутую форму при обновлении профиля и сохраняет ввод при ошибке.
 */
export const ReminderSection = ({ profile }: IReminderSectionProps) => {
  const { eventReminder24hEnabled, eventReminder1hEnabled } = profile;
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<IReminderFormValues>({
    defaultValues: buildReminderUpdate(profile),
    resolver: zodResolver(reminderFormSchema),
  });
  const { field: daily } = useController({ control, name: 'eventReminder24hEnabled' });
  const { field: hourly } = useController({ control, name: 'eventReminder1hEnabled' });
  const { updateProfile } = useProfileMutations();
  const [error, setError] = useState<string | null>(null);
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    if (!isDirty && !isSubmitting) {
      reset({ eventReminder24hEnabled, eventReminder1hEnabled });
    }
  }, [eventReminder24hEnabled, eventReminder1hEnabled, isDirty, isSubmitting, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    setHasSaved(false);
    try {
      const savedProfile = await updateProfile(buildReminderUpdate(values));
      reset(buildReminderUpdate(savedProfile));
      setHasSaved(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить. Попробуйте ещё раз.'));
    }
  });

  return (
    <ProfileSection
      title="Напоминания о мероприятиях"
      description="Напомним о начале мероприятий, участие в которых подтверждено."
      onSubmit={onSubmit}
      isSubmitting={isSubmitting}
      isSaved={hasSaved && !isDirty}
      error={error}
    >
      <fieldset className="flex min-w-0 flex-col gap-2" disabled={isSubmitting}>
        <legend className="mb-2 text-base font-medium text-foreground">Когда напомнить</legend>
        <Checkbox
          name={daily.name}
          isSelected={daily.value}
          onChange={daily.onChange}
          onBlur={daily.onBlur}
          isDisabled={isSubmitting}
        >
          <Checkbox.Content className="min-h-11 gap-3">
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label className="text-base text-foreground">Напомнить за сутки</Label>
          </Checkbox.Content>
        </Checkbox>
        <Checkbox
          name={hourly.name}
          isSelected={hourly.value}
          onChange={hourly.onChange}
          onBlur={hourly.onBlur}
          isDisabled={isSubmitting}
        >
          <Checkbox.Content className="min-h-11 gap-3">
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Label className="text-base text-foreground">Напомнить за час</Label>
          </Checkbox.Content>
        </Checkbox>
      </fieldset>
    </ProfileSection>
  );
};
