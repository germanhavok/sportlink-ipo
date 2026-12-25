'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, shouldRetryRequest } from '@/shared/api/errors';
import { getActivityFormats, type IActivityFormatMeta } from '@/shared/api/myEvents';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { getCreateEventAccess } from '../model/access';
import { EventWizard } from './EventWizard';
import { EventWizardSkeleton } from './EventWizardSkeleton';

/**
 * Пускает в мастер только участника и допущенную организацию.
 * Гостю открывает вход и оставляет его на этой странице. Админу объясняет, что создавать нельзя.
 */
export const CreateEventGate = () => {
  const openLogin = useAuthModalStore((store) => store.open);
  const openedLogin = useRef(false);
  const me = useQuery(getMeQueryOptions());
  const access = getCreateEventAccess(me.data, me.isPending);

  useEffect(() => {
    if (access !== 'guest' || openedLogin.current) {
      return;
    }
    openedLogin.current = true;
    openLogin();
  }, [access, openLogin]);

  const formats = useQuery({
    queryKey: [EQueryEnum.GetActivityFormats],
    queryFn: ({ signal }) => getActivityFormats(signal),
    enabled: access === 'allowed',
    staleTime: 300_000,
    retry: shouldRetryRequest,
  });

  if (me.isPending || access === 'loading') {
    return <EventWizardSkeleton />;
  }
  if (me.isError) {
    return <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(me.error)} />;
  }
  if (access === 'guest') {
    return (
      <PageMessage
        title="Создание встречи"
        description="Войдите, чтобы опубликовать встречу. После входа вы останетесь на этой странице."
      >
        <Button className={primaryButtonClassName} onPress={openLogin}>
          Войти
        </Button>
      </PageMessage>
    );
  }
  if (access === 'admin') {
    return (
      <PageMessage
        title="Администратор не создаёт мероприятия"
        description="Справочник и модерация — в панели администратора. Встречу публикует участник или допущенная организация."
      />
    );
  }
  if (access === 'organization-pending' || access === 'organization-rejected') {
    const reason = me.data?.organization?.rejectionReason;
    return (
      <PageMessage
        title={access === 'organization-rejected' ? 'Организация не допущена' : 'Ваша организация на рассмотрении'}
        description={
          access === 'organization-rejected'
            ? reason
              ? `Создавать мероприятия можно после одобрения. Причина: ${reason}`
              : 'Создавать мероприятия можно после одобрения.'
            : 'Создавать мероприятия можно после одобрения.'
        }
      >
        <TransitionLink href={ERoutesEnum.MyOrganization} className={primaryButtonClassName}>
          В кабинет организации
        </TransitionLink>
      </PageMessage>
    );
  }
  if (formats.isPending) {
    return <EventWizardSkeleton />;
  }
  if (formats.isError) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorAlert title="Не удалось загрузить форматы" message={getApiErrorMessage(formats.error)} />
        <Button className={primaryButtonClassName} onPress={() => void formats.refetch()}>
          Повторить
        </Button>
      </div>
    );
  }

  return <ReadyWizard formats={formats.data} role={me.data?.role ?? 'user'} />;
};

const ReadyWizard = ({
  formats,
  role,
}: {
  formats: IActivityFormatMeta[];
  role: 'user' | 'organization' | 'admin';
}) => {
  if (role === 'admin') {
    return null;
  }
  return <EventWizard formats={formats} role={role} />;
};
