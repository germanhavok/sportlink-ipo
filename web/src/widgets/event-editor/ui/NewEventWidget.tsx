'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { EventEditorForm, toCreateEventRequest, type IEventEditorFormValues } from '@/features/event-editor';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorDetails, getApiErrorMessage, getApiErrorStatus, shouldRetryRequest } from '@/shared/api/errors';
import { createEvent, eventKeys, getActivityFormats, type IActivityFormatMeta } from '@/shared/api/myEvents';
import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { ERoutesEnum, getMyEventRoute } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useTransitionRouter } from '@/shared/ui/TransitionLink/lib/useTransitionRouter';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { EventEditorWidgetSkeleton } from './EventEditorWidgetSkeleton';

/** Проверяет роль перед созданием личного черновика; для организации не обещает недоступную публикацию. */
export const NewEventWidget = () => {
  const openLogin = useAuthModalStore((store) => store.openWithReturn);
  const me = useQuery(getMeQueryOptions());
  const formats = useQuery({
    queryKey: [EQueryEnum.GetActivityFormats],
    queryFn: ({ signal }) => getActivityFormats(signal),
    enabled: me.data?.role === 'user',
    staleTime: 300000,
    retry: shouldRetryRequest,
  });
  if (me.isPending) return <EventEditorWidgetSkeleton hasLead />;
  if (me.isError) return <ErrorAlert title="Не удалось проверить аккаунт" message={getApiErrorMessage(me.error)} />;
  if (!me.data)
    return (
      <PageMessage
        title="Создание мероприятия"
        description="Войдите в аккаунт участника, чтобы создать личное мероприятие."
      >
        <Button onPress={() => openLogin(ERoutesEnum.CreateEvent)}>Войти</Button>
      </PageMessage>
    );
  if (me.data.role !== 'user')
    return (
      <PageMessage
        title="Личные мероприятия — для участников"
        description="Создание мероприятий доступно только обычным пользователям. Создание от имени организации пока не подключено."
      />
    );
  if (formats.isPending) return <EventEditorWidgetSkeleton hasLead />;
  if (formats.isError)
    return (
      <div className="flex flex-col gap-4">
        <ErrorAlert title="Не удалось загрузить форматы" message={getApiErrorMessage(formats.error)} />
        <Button onPress={() => void formats.refetch()}>Повторить</Button>
      </div>
    );
  return <CreateDraftForm key={me.data.id} formats={formats.data} />;
};

interface ICreateDraftFormProps {
  formats: IActivityFormatMeta[];
}

/** Создаёт только черновик; после неопределённого результата блокирует повтор до проверки собственного списка. */
const CreateDraftForm = ({ formats }: ICreateDraftFormProps) => {
  const router = useTransitionRouter();
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<{ message: string; details: string[] }>();
  const creation = useMutation({ mutationKey: [EMutationEnum.CreateEvent], mutationFn: createEvent, retry: false });
  const submit = async (values: IEventEditorFormValues) => {
    if (busy.current || blocked) return;
    busy.current = true;
    setError(undefined);
    try {
      const created = await creation.mutateAsync(toCreateEventRequest(values));
      setBlocked(true);
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
      router.push(getMyEventRoute(created.id));
    } catch (failure) {
      const status = getApiErrorStatus(failure);
      setError({ message: getApiErrorMessage(failure), details: getApiErrorDetails(failure) });
      setBlocked(status === undefined || status >= 500);
    } finally {
      busy.current = false;
    }
  };
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Создайте черновик</h1>
        <p className="mt-2 text-zinc-600">
          Сохраните сведения. Публикация — отдельный шаг, до неё мероприятие видите только вы.
        </p>
      </div>
      {blocked && !creation.isSuccess && (
        <p role="alert" className="rounded-xl bg-amber-500/10 p-4">
          Результат создания не подтверждён: возможно, черновик уже сохранён. Проверьте «Мои мероприятия» перед новой
          попыткой.
        </p>
      )}
      <EventEditorForm
        formats={formats}
        onSubmit={submit}
        saveError={error}
        isBlocked={blocked}
        submitLabel="Сохранить черновик"
      />
      <TransitionLink href={ERoutesEnum.MyEvents} className={secondaryButtonClassName}>
        Мои мероприятия
      </TransitionLink>
    </div>
  );
};
