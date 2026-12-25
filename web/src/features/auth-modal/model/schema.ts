import { useZodAuthValidators } from '@/shared/ui/form/lib/useZodAuthValidators';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { infer as InferType, object } from 'zod';

export const useAuthModalFormSchema = () => {
  const { loginValidator, passwordValidator } = useZodAuthValidators();
  const schema = useMemo(
    () =>
      object({
        login: loginValidator,
        password: passwordValidator,
      }),
    [loginValidator, passwordValidator],
  );

  const resolvedSchema = useMemo(() => zodResolver(schema), [schema]);

  return { schema, resolvedSchema };
};

export const authModalFormInitialValues: IAuthModalFormValues = {
  login: '',
  password: '',
};

export type IAuthModalFormValues = InferType<ReturnType<typeof useAuthModalFormSchema>['schema']>;
export type IAuthModalFormErrors = Record<NonNullable<keyof IAuthModalFormValues>, string>;
