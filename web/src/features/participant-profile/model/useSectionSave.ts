import { getApiErrorMessage } from '@/shared/api/errors';
import { useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

/**
 * Сохранение одного раздела профиля: ошибка текстом, «Сохранено» до следующего изменения.
 * После успеха форма принимает отправленные значения как исходные, чтобы `isDirty` снова был `false`.
 */
export const useSectionSave = <V extends FieldValues>(
  form: UseFormReturn<V>,
  save: (values: V) => Promise<unknown>,
) => {
  const [error, setError] = useState<string | null>(null);
  const [hasSaved, setHasSaved] = useState(false);

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    setHasSaved(false);
    try {
      await save(values);
      form.reset(values);
      setHasSaved(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить. Попробуйте ещё раз.'));
    }
  });

  return {
    onSubmit,
    error,
    isSubmitting: form.formState.isSubmitting,
    isSaved: hasSaved && !form.formState.isDirty,
  };
};
