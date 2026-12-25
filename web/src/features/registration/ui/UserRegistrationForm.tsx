'use client';

import { getPostRegisterUserMutationOptions } from '@/shared/api/auth/api/postRegisterUser';
import type { ITokenPair } from '@/shared/api/auth/model/types';
import { LOGIN_HINT, PASSWORD_HINT } from '@/shared/ui/form/lib/useZodAuthValidators';
import { FormPasswordInput } from '@/shared/ui/form/ui/PasswordInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getRegistrationErrorFeedback } from '../model/errors';
import { toRegisterUserRequest } from '../model/mappers';
import {
  IUserRegistrationFormValues,
  useUserRegistrationFormSchema,
  userRegistrationFormInitialValues,
} from '../model/schema';
import { AUTO_LOGIN_FAILED_MESSAGE, useCompleteRegistration } from '../model/useCompleteRegistration';
import { IRegistrationFormError, RegistrationSubmitSection } from './RegistrationSubmitSection';

export interface IUserRegistrationFormProps {
  /** Вызывается после успешной регистрации и входа, перед переходом на следующую страницу. */
  onRegistered?: () => void;
  returnTo?: string;
}

/** Регистрирует участника и передаёт адрес возврата на страницу знакомства. */
export const UserRegistrationForm = ({ onRegistered, returnTo }: IUserRegistrationFormProps) => {
  const { resolvedSchema } = useUserRegistrationFormSchema();
  const { mutateAsync: registerUser } = useMutation(getPostRegisterUserMutationOptions());
  const completeRegistration = useCompleteRegistration('user', onRegistered, returnTo);
  const [formError, setFormError] = useState<IRegistrationFormError>();

  const {
    control,
    handleSubmit,
    setError,
    trigger,
    getFieldState,
    formState: { isSubmitting },
  } = useForm<IUserRegistrationFormValues>({
    defaultValues: userRegistrationFormInitialValues,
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
      tokens = await registerUser(toRegisterUserRequest(values));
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
    <form className="flex flex-col gap-6" onSubmit={onSubmit} noValidate>
      <div className="flex flex-col gap-4">
        <FormTextInput<IUserRegistrationFormValues>
          control={control}
          name="name"
          label="Как вас зовут"
          placeholder="Например, Анна Петрова"
          description="Так к вам будут обращаться на платформе."
          autoComplete="name"
        />
        <FormTextInput<IUserRegistrationFormValues>
          control={control}
          name="login"
          label="Логин"
          placeholder="Например, anna.petrova"
          description={LOGIN_HINT}
          autoComplete="username"
        />
        <FormPasswordInput<IUserRegistrationFormValues>
          control={control}
          name="password"
          label="Пароль"
          placeholder="Придумайте пароль"
          description={PASSWORD_HINT}
          autoComplete="new-password"
        />
        <FormPasswordInput<IUserRegistrationFormValues>
          control={control}
          name="passwordConfirm"
          label="Повторите пароль"
          placeholder="Введите пароль ещё раз"
          autoComplete="new-password"
        />
      </div>
      <RegistrationSubmitSection formError={formError} isSubmitting={isSubmitting} submitLabel="Зарегистрироваться" />
    </form>
  );
};
