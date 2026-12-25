'use client';

import { getUserRoleLabel } from '@/entities/account/model/roles';
import {
  getRegisterRoute,
  IRegistrationType,
  OrganizationRegistrationForm,
  RegistrationTypeChoice,
  UserRegistrationForm,
} from '@/features/registration';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowLeft } from '@gravity-ui/icons';
import { Alert } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

export interface IRegisterPageContentProps {
  registrationType: IRegistrationType | null;
  /** Проверенный внутренний путь возврата после регистрации участника. */
  returnTo?: string;
}

const PAGE_TITLES: Record<IRegistrationType, { title: string; description: string }> = {
  user: {
    title: 'Регистрация участника',
    description: 'Заполните четыре поля — и сразу сможете пользоваться платформой.',
  },
  organization: {
    title: 'Регистрация организации',
    description:
      'Расскажите об организации. Администратор проверит заявку, после одобрения страница организации станет видна всем.',
  },
};

const FORM_PANEL_CLASS_NAME = 'rounded-xl bg-background p-5 tablet-md:p-8';

const RegisterPageContent = ({ registrationType, returnTo }: IRegisterPageContentProps) => {
  const { data: me, isPending } = useQuery(getMeQueryOptions());
  const [isRegistered, setIsRegistered] = useState(false);
  const pageTitle = registrationType ? PAGE_TITLES[registrationType] : null;

  const renderBody = () => {
    if (isRegistered) {
      return (
        <Alert status="success" role="status">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title className="text-base font-semibold">Регистрация прошла успешно</Alert.Title>
            <Alert.Description className="text-base">Открываем следующую страницу…</Alert.Description>
          </Alert.Content>
        </Alert>
      );
    }

    if (isPending) {
      return (
        <div role="status" aria-busy="true" aria-label="Загрузка формы регистрации">
          <Skeleton
            loading
            count={3}
            containerClassName="gap-3"
            className="h-14 w-full rounded-(--sl-radius-control)"
          />
        </div>
      );
    }

    if (me) {
      return (
        <PageMessage
          headingLevel="h2"
          title="Вы уже вошли"
          description={`Вы вошли как ${me.name} (${getUserRoleLabel(me.role).toLowerCase()}). Чтобы зарегистрировать другой аккаунт, сначала выйдите из этого.`}
        >
          <TransitionLink
            href={me.role === 'organization' ? ERoutesEnum.MyOrganization : ERoutesEnum.Home}
            className={primaryButtonClassName}
          >
            {me.role === 'organization' ? 'Перейти в кабинет' : 'На главную'}
          </TransitionLink>
        </PageMessage>
      );
    }

    if (registrationType === 'user') {
      return (
        <div className={FORM_PANEL_CLASS_NAME}>
          <UserRegistrationForm onRegistered={() => setIsRegistered(true)} returnTo={returnTo} />
        </div>
      );
    }

    if (registrationType === 'organization') {
      return (
        <div className={FORM_PANEL_CLASS_NAME}>
          <OrganizationRegistrationForm onRegistered={() => setIsRegistered(true)} />
        </div>
      );
    }

    return <RegistrationTypeChoice returnTo={returnTo} />;
  };

  return (
    <main className="sl-page sl-page--narrow flex flex-col gap-6">
      {pageTitle && !isRegistered && (
        <TransitionLink
          href={getRegisterRoute(undefined, returnTo)}
          className="inline-flex min-h-12 w-fit items-center gap-2 rounded-md text-base font-medium text-foreground underline-offset-4 hover:underline outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0"
        >
          <ArrowLeft width={18} height={18} aria-hidden="true" />
          Выбрать другой тип аккаунта
        </TransitionLink>
      )}
      <div className="flex flex-col gap-2">
        <h1 className="text-title font-semibold text-foreground">{pageTitle?.title ?? 'Регистрация'}</h1>
        <p className="text-body-large text-zinc-700">
          {pageTitle?.description ?? 'Выберите, кто вы, — от этого зависит, какие данные понадобятся.'}
        </p>
      </div>
      {renderBody()}
    </main>
  );
};

export default RegisterPageContent;
