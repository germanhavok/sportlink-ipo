'use client';

import { OrganizationProfileFields } from '@/features/organization-profile-form';
import { getPostRegisterOrganizationMutationOptions } from '@/shared/api/auth/api/postRegisterOrganization';
import type { ITokenPair } from '@/shared/api/auth/model/types';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { LOGIN_HINT, PASSWORD_HINT } from '@/shared/ui/form/lib/useZodAuthValidators';
import { FormPasswordInput } from '@/shared/ui/form/ui/PasswordInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getRegistrationErrorFeedback } from '../model/errors';
import { toRegisterOrganizationRequest } from '../model/mappers';
import {
  IOrganizationRegistrationFormValues,
  organizationRegistrationFormInitialValues,
  useOrganizationRegistrationFormSchema,
} from '../model/schema';
import { AUTO_LOGIN_FAILED_MESSAGE, useCompleteRegistration } from '../model/useCompleteRegistration';
import { IRegistrationFormError, RegistrationSubmitSection } from './RegistrationSubmitSection';

/** Регистрация аккаунта организации: данные для входа, представитель и профиль организации. */
export interface IOrganizationRegistrationFormProps {
  /** Вызывается после успешной регистрации и входа, перед переходом на следующую страницу. */
  onRegistered?: () => void;
}

export const OrganizationRegistrationForm = ({ onRegistered }: IOrganizationRegistrationFormProps) => {
  const { resolvedSchema } = useOrganizationRegistrationFormSchema();
  const sportsQuery = useQuery(getSportsQueryOptions());
  const { mutateAsync: registerOrganization } = useMutation(getPostRegisterOrganizationMutationOptions());
  const completeRegistration = useCompleteRegistration('organization', onRegistered);
  const [formError, setFormError] = useState<IRegistrationFormError>();

  const {
    control,
    handleSubmit,
    setError,
    trigger,
    getFieldState,
    formState: { isSubmitting },
  } = useForm<IOrganizationRegistrationFormValues>({
    defaultValues: organizationRegistrationFormInitialValues,
    resolver: resolvedSchema,
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  // Повтор пароля перепроверяем, когда меняется сам пароль
  const password = useWatch({ control, name: 'password' });
  useEffect(() => {
    if (getFieldState('passwordConfirm').isTouched) {
      void trigger('passwordConfirm');
    }
  }, [password, getFieldState, trigger]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(undefined);

    let tokens: ITokenPair;
    try {
      tokens = await registerOrganization(toRegisterOrganizationRequest(values));
    } catch (error) {
      const feedback = getRegistrationErrorFeedback(error);
      if (feedback.loginError) {
        setError('login', { type: 'server', message: feedback.loginError }, { shouldFocus: true });
      }
      setFormError(feedback.formError);
      return;
    }

    try {
      await completeRegistration(tokens);
    } catch {
      setFormError({ message: AUTO_LOGIN_FAILED_MESSAGE, details: [] });
    }
  });

  return (
    <form className="flex flex-col gap-8" onSubmit={onSubmit} noValidate>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 text-subtitle font-semibold text-foreground">Данные для входа</legend>
        <FormTextInput<IOrganizationRegistrationFormValues>
          control={control}
          name="login"
          label="Логин"
          placeholder="Например, ladya.club"
          description={LOGIN_HINT}
          autoComplete="username"
        />
        <FormPasswordInput<IOrganizationRegistrationFormValues>
          control={control}
          name="password"
          label="Пароль"
          placeholder="Придумайте пароль"
          description={PASSWORD_HINT}
          autoComplete="new-password"
        />
        <FormPasswordInput<IOrganizationRegistrationFormValues>
          control={control}
          name="passwordConfirm"
          label="Повторите пароль"
          placeholder="Введите пароль ещё раз"
          autoComplete="new-password"
        />
        <FormTextInput<IOrganizationRegistrationFormValues>
          control={control}
          name="representativeName"
          label="Ваше имя"
          placeholder="Например, Иван Петров"
          description="Имя представителя организации, который ведёт этот аккаунт."
          autoComplete="name"
        />
      </fieldset>

      <OrganizationProfileFields<IOrganizationRegistrationFormValues>
        control={control}
        sports={sportsQuery.data ?? []}
        isSportsLoading={sportsQuery.isLoading}
        isSportsError={sportsQuery.isError}
        onSportsRetry={() => void sportsQuery.refetch()}
      />

      <RegistrationSubmitSection
        formError={formError}
        isSubmitting={isSubmitting}
        submitLabel="Отправить заявку"
        note="После регистрации заявку проверит администратор. Пока идёт проверка, страница организации не видна другим людям, но вы уже сможете войти в кабинет и следить за статусом."
      />
    </form>
  );
};
