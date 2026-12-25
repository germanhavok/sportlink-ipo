'use client';

import { getOrganizationCabinetAccess } from '@/entities/account/model/access';
import { getUserRoleLabel } from '@/entities/account/model/roles';
import { OrganizationProfileDetails, OrganizationStatusCard } from '@/entities/organization';
import { CreateEventLink } from '@/features/account-menu/ui/CreateEventLink';
import { useAuthModalStore } from '@/features/auth-modal';
import { EditOrganizationForm, getOrganizationSavedMessage } from '@/features/edit-organization';
import { getRegisterRoute } from '@/features/registration';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getMyOrganizationQueryOptions } from '@/shared/api/organizations/api/getMyOrganization';
import type { IOrganization } from '@/shared/api/organizations/model/types';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum, getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { ErrorScreen } from '@/shared/ui/ErrorScreen';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { AccountSidebar } from '@/widgets/account-sidebar';
import { Alert, Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

const PageSkeleton = () => (
  <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label="Загрузка кабинета">
    <Skeleton loading className="h-10 w-2/3 rounded-lg" />
    <Skeleton loading className="h-56 w-full rounded-xl" />
    <Skeleton loading className="h-72 w-full rounded-xl" />
  </div>
);

const MyOrganizationPageContent = () => {
  const { data: me, isPending: isMePending } = useQuery(getMeQueryOptions());
  const access = getOrganizationCabinetAccess({ me, isLoading: isMePending });
  const organizationQuery = useQuery(getMyOrganizationQueryOptions({ enabled: access === 'allowed' }));
  const openAuthModal = useAuthModalStore((store) => store.open);

  const [isEditing, setIsEditing] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string>();
  const editHeadingRef = useRef<HTMLHeadingElement>(null);
  const savedMessageRef = useRef<HTMLDivElement>(null);

  // Переносим фокус к началу формы/сообщению, чтобы пользователь клавиатуры и скринридера не терялся
  useEffect(() => {
    if (isEditing) {
      editHeadingRef.current?.focus();
    }
  }, [isEditing]);

  useEffect(() => {
    if (savedMessage) {
      savedMessageRef.current?.focus();
    }
  }, [savedMessage]);

  const startEditing = () => {
    setSavedMessage(undefined);
    setIsEditing(true);
  };

  const handleSaved = (previous: IOrganization, updated: IOrganization) => {
    setIsEditing(false);
    setSavedMessage(getOrganizationSavedMessage(previous.status, updated.status));
  };

  const renderContent = () => {
    if (access === 'loading') {
      return <PageSkeleton />;
    }

    if (access === 'guest') {
      return (
        <PageMessage
          title="Кабинет организации"
          description="Чтобы открыть кабинет, войдите в аккаунт организации. Если организация ещё не зарегистрирована, подайте заявку — это займёт несколько минут."
        >
          <Button type="button" className={primaryButtonClassName} onPress={openAuthModal}>
            Войти
          </Button>
          <TransitionLink href={getRegisterRoute('organization')} className={secondaryButtonClassName}>
            Зарегистрировать организацию
          </TransitionLink>
        </PageMessage>
      );
    }

    if (access === 'forbidden' && me) {
      return (
        <ErrorScreen
          code="403"
          title="Этот раздел — для организаций"
          description={
            me.role === 'admin'
              ? 'Вы вошли как администратор. Проверка организаций доступна в панели администратора.'
              : `Вы вошли как ${getUserRoleLabel(me.role).toLowerCase()}. Кабинет доступен только аккаунтам организаций.`
          }
        >
          <TransitionLink href={ERoutesEnum.Home} className={primaryButtonClassName}>
            На главную
          </TransitionLink>
          <TransitionLink href={ERoutesEnum.Organizations} className={secondaryButtonClassName}>
            Смотреть организации
          </TransitionLink>
        </ErrorScreen>
      );
    }

    if (organizationQuery.isPending) {
      return <PageSkeleton />;
    }

    if (organizationQuery.isError) {
      return (
        <div className="flex flex-col items-start gap-4">
          <h1 className="text-title font-semibold text-foreground">Кабинет организации</h1>
          <ErrorAlert
            title="Не удалось загрузить данные организации"
            message={getApiErrorMessage(organizationQuery.error)}
          />
          <Button type="button" className={primaryButtonClassName} onPress={() => void organizationQuery.refetch()}>
            Попробовать ещё раз
          </Button>
        </div>
      );
    }

    const organization = organizationQuery.data;

    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4 tablet-md:flex-row tablet-md:items-start tablet-md:justify-between">
          <div className="flex flex-col gap-1">
            <p className="text-base text-zinc-600">Кабинет организации</p>
            <h1 className="text-title font-semibold wrap-break-word text-foreground">{organization.name}</h1>
          </div>
          {organization.status === 'approved' && <CreateEventLink />}
        </div>

        {savedMessage && (
          <div ref={savedMessageRef} tabIndex={-1} className="outline-none">
            <Alert status="success" role="status">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description className="text-base">{savedMessage}</Alert.Description>
              </Alert.Content>
            </Alert>
          </div>
        )}

        {isEditing ? (
          <section
            className="flex flex-col gap-6 rounded-xl bg-background p-5 tablet-md:p-8"
            aria-labelledby="edit-organization-heading"
          >
            <h2
              id="edit-organization-heading"
              ref={editHeadingRef}
              tabIndex={-1}
              className="text-title font-semibold text-foreground outline-none"
            >
              {organization.status === 'rejected' ? 'Исправление заявки' : 'Изменение данных'}
            </h2>
            <EditOrganizationForm
              organization={organization}
              onCancel={() => setIsEditing(false)}
              onSaved={(updated) => handleSaved(organization, updated)}
            />
          </section>
        ) : (
          <>
            <OrganizationStatusCard organization={organization}>
              {organization.status === 'pending' && (
                <Button type="button" className={cn(secondaryButtonClassName, 'w-fit')} onPress={startEditing}>
                  Изменить заявку
                </Button>
              )}
              {organization.status === 'rejected' && (
                <div className="flex flex-col items-start gap-2 pt-1">
                  <Button type="button" className={primaryButtonClassName} onPress={startEditing}>
                    Исправить и отправить повторно
                  </Button>
                  <p className="text-base text-zinc-700">После сохранения заявка вернётся на рассмотрение.</p>
                </div>
              )}
              {organization.status === 'approved' && (
                <TransitionLink
                  href={getOrganizationRoute(organization.id)}
                  className={cn(secondaryButtonClassName, 'w-fit')}
                >
                  Открыть публичную страницу
                </TransitionLink>
              )}
            </OrganizationStatusCard>

            <section
              className="flex flex-col gap-6 rounded-xl bg-background p-5 tablet-md:p-8"
              aria-labelledby="organization-profile-heading"
            >
              <div className="flex flex-col gap-3 tablet-md:flex-row tablet-md:items-center tablet-md:justify-between">
                <h2 id="organization-profile-heading" className="text-subtitle font-semibold text-foreground">
                  Данные организации
                </h2>
                {organization.status === 'approved' && (
                  <Button type="button" className={secondaryButtonClassName} onPress={startEditing}>
                    Изменить данные
                  </Button>
                )}
              </div>
              <OrganizationProfileDetails organization={organization} showEmptyFields />
            </section>
          </>
        )}
      </div>
    );
  };

  return (
    <main className="sl-page sl-account-layout">
      <AccountSidebar />
      <div className="sl-account-content">{renderContent()}</div>
    </main>
  );
};

export default MyOrganizationPageContent;
