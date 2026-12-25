'use client';

import { getPostLoginRedirect } from '@/entities/account/model/access';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getPostLoginMutationOptions } from '@/shared/api/auth/api/postLogin';
import type { ITokenPair } from '@/shared/api/auth/model/types';
import { getApiErrorDetails } from '@/shared/api/errors';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { parseReturnToPath, withReturnTo } from '@/shared/lib/returnTo';
import { getAccessTokenRole, PERSIST_TOKENS_ERROR_MESSAGE, useApplyTokenPair } from '@/shared/model/auth';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormPasswordInput } from '@/shared/ui/form/ui/PasswordInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { Button, Modal } from '@heroui/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { getLoginErrorMessage } from '../model/errors';
import { authModalFormInitialValues, IAuthModalFormValues, useAuthModalFormSchema } from '../model/schema';
import { useAuthModalStore } from '../model/store';

interface ILoginFormError {
  message: string;
  details: string[];
}

/** Рендерит окно входа и сохраняет адрес возврата при переходе к регистрации. */
export const AuthModal = () => {
  const isOpen = useAuthModalStore((store) => store.isOpen);
  const returnTo = parseReturnToPath(useAuthModalStore((store) => store.returnTo));
  const close = useAuthModalStore((store) => store.close);
  const pathname = usePathname();
  const router = useTransitionRouter();
  const queryClient = useQueryClient();
  const applyTokenPair = useApplyTokenPair();
  const { resolvedSchema } = useAuthModalFormSchema();
  const { mutateAsync: login } = useMutation(getPostLoginMutationOptions());
  const [formError, setFormError] = useState<ILoginFormError>();
  const [isAdminNoticeVisible, setIsAdminNoticeVisible] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<IAuthModalFormValues>({
    defaultValues: authModalFormInitialValues,
    resolver: resolvedSchema,
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const handleClose = () => {
    close();
    reset();
    setFormError(undefined);
    setIsAdminNoticeVisible(false);
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(undefined);

    let tokens: ITokenPair;
    try {
      tokens = await login(values);
    } catch (error) {
      setFormError({ message: getLoginErrorMessage(error), details: getApiErrorDetails(error) });
      return;
    }

    try {
      await applyTokenPair(tokens);
    } catch {
      setFormError({ message: PERSIST_TOKENS_ERROR_MESSAGE, details: [] });
      return;
    }

    // Роль — из claim access-токена; если его не удалось прочитать, спрашиваем у бэкенда
    const role =
      getAccessTokenRole(tokens.access_token) ??
      (await queryClient.fetchQuery(getMeQueryOptions()).catch(() => null))?.role ??
      null;

    if (role === 'admin') {
      reset();
      setIsAdminNoticeVisible(true);
      return;
    }

    handleClose();
    const redirectTo = returnTo ?? getPostLoginRedirect(role, pathname);
    if (redirectTo) {
      router.push(redirectTo);
    }
  });

  return (
    <Modal.Root isOpen={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <Modal.Backdrop className="bg-foreground/30">
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-110 rounded-xl bg-background p-6 tablet-md:p-8">
            <Modal.CloseTrigger aria-label="Закрыть" className="size-12 min-w-12" />
            {isAdminNoticeVisible ? (
              <>
                <Modal.Header>
                  <Modal.Heading className="text-title font-semibold text-foreground">
                    Вы вошли как администратор
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body className="flex flex-col gap-5">
                  <p className="text-body-large text-zinc-700">
                    Проверка организаций и работа с пользователями находятся в панели администратора. На этом сайте вы
                    видите страницы так же, как посетители.
                  </p>
                  <Button type="button" className={cn(primaryButtonClassName, 'w-full')} onPress={handleClose}>
                    Понятно
                  </Button>
                </Modal.Body>
              </>
            ) : (
              <>
                <Modal.Header>
                  <Modal.Heading className="text-[length:clamp(2.25rem,4vw,3.375rem)] leading-[1.1] font-semibold tracking-[-0.055em] text-foreground">
                    Вход
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body>
                  <p className="mt-2 text-body-large text-zinc-700">
                    Введите логин и пароль, которые вы указали при регистрации.
                  </p>
                  <form className="mt-5 flex flex-col gap-4" onSubmit={onSubmit} noValidate>
                    <FormTextInput<IAuthModalFormValues>
                      label="Логин"
                      placeholder="Введите логин"
                      control={control}
                      name="login"
                      autoComplete="username"
                    />
                    <FormPasswordInput<IAuthModalFormValues>
                      label="Пароль"
                      placeholder="Введите пароль"
                      control={control}
                      name="password"
                      autoComplete="current-password"
                    />
                    {formError && <ErrorAlert message={formError.message} details={formError.details} />}
                    <Button
                      type="submit"
                      isPending={isSubmitting}
                      className={cn(primaryButtonClassName, 'mt-1 w-full')}
                    >
                      {isSubmitting ? 'Входим…' : 'Войти'}
                    </Button>
                  </form>
                  <p className="mt-5 text-center text-base text-zinc-600">
                    Нет аккаунта?{' '}
                    <TransitionLink
                      href={withReturnTo(ERoutesEnum.Register, returnTo)}
                      onClick={handleClose}
                      className="font-medium text-foreground underline underline-offset-4 hover:text-zinc-600"
                    >
                      Зарегистрироваться
                    </TransitionLink>
                  </p>
                </Modal.Body>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
