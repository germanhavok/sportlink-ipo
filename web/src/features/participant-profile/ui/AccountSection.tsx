'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getPatchMeMutationOptions } from '@/shared/api/auth/api/patchMe';
import { LOGIN_HINT } from '@/shared/ui/form/lib/useZodAuthValidators';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { Skeleton } from '@/shared/ui/Skeleton';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { accountFormSchema, type IAccountFormValues } from '../model/schema';
import { useSectionSave } from '../model/useSectionSave';
import { ProfileSection } from './ProfileSection';

const resolver = zodResolver(accountFormSchema);

interface IAccountFormProps {
  defaultValues: IAccountFormValues;
}

const AccountForm = ({ defaultValues }: IAccountFormProps) => {
  const queryClient = useQueryClient();
  const patchMe = useMutation(
    getPatchMeMutationOptions({
      onSuccess: (me) => queryClient.setQueryData(getMeQueryOptions().queryKey, me),
    }),
  );
  const form = useForm<IAccountFormValues>({ defaultValues, resolver });
  const section = useSectionSave(form, (values) =>
    patchMe.mutateAsync({ name: values.name.trim(), login: values.login.trim() }),
  );

  return (
    <ProfileSection
      title="Личные данные"
      description="Имя видят другие участники и организаторы. Логин нужен для входа — он не чувствителен к регистру."
      {...section}
    >
      <div className="grid gap-4 tablet-md:grid-cols-2">
        <FormTextInput<IAccountFormValues> name="name" control={form.control} label="Имя" autoComplete="name" />
        <FormTextInput<IAccountFormValues>
          name="login"
          control={form.control}
          label="Логин"
          description={LOGIN_HINT}
          autoComplete="username"
        />
      </div>
    </ProfileSection>
  );
};

/** Скелетон раздела «Личные данные»: повторяет панель с заголовком, двумя полями и кнопкой, чтобы форма не сдвигала разметку. */
const AccountSectionSkeleton = () => (
  <div role="status" aria-label="Загружаем личные данные" className="sl-panel flex flex-col gap-5">
    <span className="sr-only">Загружаем личные данные…</span>
    <div className="flex flex-col gap-1" aria-hidden="true">
      <Skeleton className="h-7 w-48 max-w-full rounded-lg" />
      {/* Описание раздела переносится на две строки */}
      <div className="flex max-w-prose flex-col gap-1">
        <Skeleton className="h-6 w-full rounded-lg" />
        <Skeleton className="h-6 w-2/3 rounded-lg" />
      </div>
    </div>
    <div className="grid gap-4 tablet-md:grid-cols-2" aria-hidden="true">
      {[0, 1].map((index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="h-5 w-24 rounded-lg" />
          <Skeleton className="h-13 w-full rounded-(--sl-radius-control)" />
          {/* Подсказка под «Логином» в узкой колонке занимает две строки */}
          {index === 1 && (
            <div className="flex flex-col gap-1">
              <Skeleton className="h-4 w-full rounded-lg" />
              <Skeleton className="h-4 w-1/2 rounded-lg" />
            </div>
          )}
        </div>
      ))}
    </div>
    <Skeleton containerClassName="tablet-sm:w-40" className="h-13 w-full rounded-(--sl-radius-control)" />
  </div>
);

/** «Личные данные»: имя и логин аккаунта. Пока аккаунт грузится — скелетон формы; при ошибке запроса раздел скрыт. */
export const AccountSection = () => {
  const { data: me, isPending } = useQuery(getMeQueryOptions());

  if (isPending) {
    return <AccountSectionSkeleton />;
  }

  return me ? <AccountForm defaultValues={{ name: me.name, login: me.login }} /> : null;
};
