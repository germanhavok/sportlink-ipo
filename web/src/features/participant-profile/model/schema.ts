import { newLoginValidator, personNameValidator } from '@/shared/ui/form/lib/useZodAuthValidators';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { array, boolean, infer as InferType, object, string } from 'zod';

/** Значения знакомства и разделов «Моего профиля»: чипы и кнопки выбора работают со строками. */
export const useProfileFormSchema = () => {
  const schema = useMemo(
    () =>
      object({
        sportIds: array(string()),
        timePresets: array(string()),
        radiusKm: string().min(1, { message: 'Выберите, как далеко готовы ехать' }),
      }),
    [],
  );
  const resolvedSchema = useMemo(() => zodResolver(schema), [schema]);

  return { schema, resolvedSchema };
};

export type IProfileFormValues = InferType<ReturnType<typeof useProfileFormSchema>['schema']>;

/** Уровень и роли по одному виду спорта. */
export const useSportInterestFormSchema = () => {
  const schema = useMemo(
    () =>
      object({
        // Строка, а не enum: кнопки выбора пишут в поле string; уровень проверяет `toSkillLevel` при сборке запроса.
        level: string().nullable(),
        roleCodes: array(string()).max(5, { message: 'Можно выбрать не больше пяти ролей' }),
      }),
    [],
  );
  const resolvedSchema = useMemo(() => zodResolver(schema), [schema]);

  return { schema, resolvedSchema };
};

export type ISportInterestFormValues = InferType<ReturnType<typeof useSportInterestFormSchema>['schema']>;

/** Имя и логин аккаунта: те же правила, что при регистрации. */
export const accountFormSchema = object({
  name: personNameValidator,
  login: newLoginValidator,
});

export type IAccountFormValues = InferType<typeof accountFormSchema>;

export const reminderFormSchema = object({
  eventReminder24hEnabled: boolean(),
  eventReminder1hEnabled: boolean(),
});

export type IReminderFormValues = InferType<typeof reminderFormSchema>;
