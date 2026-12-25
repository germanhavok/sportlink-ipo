'use client';

import { invalidateAfterChange } from '@/features/event-participation/model/useParticipationMutations';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { getPatchEventTeamMutationOptions, getPostEventTeamMutationOptions } from '@/shared/api/events/api/eventTeams';
import { cn } from '@/shared/lib/cn';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button, Modal } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { teamFormSchema, type ITeamFormValues } from '../model/schema';

export interface ITeamFormProps {
  eventId: number;
  teamId?: number;
  initialValues: ITeamFormValues;
  roles: { code: string; name: string }[];
  rolesLoading: boolean;
  rolesError: Error | null;
  onRetryRoles: () => void;
  onClose: () => void;
}

/** Рендерит форму создания или правки команды с выбором нужных ролей и повтором их загрузки; закрывает её после обновления карточки и записи капитана. */
export const TeamForm = ({
  eventId,
  teamId,
  initialValues,
  roles,
  rolesLoading,
  rolesError,
  onRetryRoles,
  onClose,
}: ITeamFormProps) => {
  const client = useQueryClient();
  const form = useForm<ITeamFormValues>({ defaultValues: initialValues, resolver: zodResolver(teamFormSchema) });
  const lookingFor = useWatch({ control: form.control, name: 'lookingFor' });
  const options = {
    onSuccess: async () => {
      await invalidateAfterChange(client, eventId);
      onClose();
    },
    onError: (error: Error) => {
      if ([403, 404, 409].includes(getApiErrorStatus(error) ?? 0)) {
        void client.invalidateQueries({ queryKey: [EQueryEnum.GetPublicEvent, eventId] });
      }
    },
  };
  const create = useMutation(getPostEventTeamMutationOptions(eventId, options));
  const update = useMutation(getPatchEventTeamMutationOptions(eventId, teamId ?? 0, options));
  const pending = create.isPending || update.isPending;
  const error = create.error ?? update.error;
  const submit = form.handleSubmit((values) => {
    const body = { ...(values.name ? { name: values.name } : {}), lookingFor: values.lookingFor };
    if (teamId === undefined) create.mutate(body);
    else update.mutate(body);
  });

  return (
    <Modal.Root isOpen onOpenChange={(open) => !open && !pending && onClose()}>
      <Modal.Backdrop className="bg-foreground/30" isDismissable={!pending}>
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-140 rounded-xl bg-background p-6 tablet-sm:p-8">
            <Modal.CloseTrigger aria-label="Закрыть" isDisabled={pending} className="size-11 min-w-11" />
            <Modal.Header className="pe-8">
              <Modal.Heading className="text-subtitle font-semibold">
                {teamId === undefined ? 'Собрать команду' : 'Изменить команду'}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="mt-5">
              <form onSubmit={submit} className="flex flex-col gap-5">
                {teamId === undefined && (
                  <p className="text-base text-zinc-700">Вы станете капитаном и сразу запишетесь в команду.</p>
                )}
                <FormTextInput
                  control={form.control}
                  name="name"
                  label="Название команды (необязательно)"
                  description={
                    teamId === undefined
                      ? 'Если оставить пустым, назовём команду по номеру.'
                      : 'Если оставить пустым, сохраним прежнее название.'
                  }
                  disabled={pending}
                />
                <fieldset disabled={pending}>
                  <legend className="mb-2 text-base font-semibold">Кого ищем</legend>
                  {rolesLoading && (
                    <div role="status" aria-label="Загружаем роли">
                      <span className="sr-only">Загружаем роли…</span>
                      <Skeleton
                        inline
                        count={4}
                        width={128}
                        className="h-13 min-w-24 rounded-[15px]"
                        containerClassName="flex-wrap gap-2"
                      />
                    </div>
                  )}
                  {rolesError && (
                    <div className="mb-3 flex flex-col items-start gap-2">
                      <ErrorAlert
                        title="Не удалось загрузить роли вида спорта"
                        message={getApiErrorMessage(rolesError)}
                      />
                      <Button
                        type="button"
                        className={secondaryButtonClassName}
                        isDisabled={pending}
                        onPress={onRetryRoles}
                      >
                        Повторить
                      </Button>
                    </div>
                  )}
                  {roles.length === 0 && !rolesLoading && !rolesError && (
                    <p className="text-base text-zinc-600">Для этого вида спорта и мероприятия роли не заданы.</p>
                  )}
                  {roles.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {roles.map((role) => {
                        const selected = lookingFor.includes(role.code);
                        return (
                          <Button
                            key={role.code}
                            type="button"
                            aria-pressed={selected}
                            isDisabled={pending || (!selected && lookingFor.length >= 10)}
                            className={cn(
                              secondaryButtonClassName,
                              'min-h-11 h-auto whitespace-normal',
                              selected && 'border-accent bg-accent/10 text-foreground',
                            )}
                            onPress={() =>
                              form.setValue(
                                'lookingFor',
                                selected ? lookingFor.filter((code) => code !== role.code) : [...lookingFor, role.code],
                                { shouldValidate: true, shouldDirty: true },
                              )
                            }
                          >
                            {role.name}
                          </Button>
                        );
                      })}
                    </div>
                  )}
                  {form.formState.errors.lookingFor && (
                    <p role="alert" className="mt-2 text-base text-danger">
                      {form.formState.errors.lookingFor.message}
                    </p>
                  )}
                </fieldset>
                {error && <ErrorAlert message={getApiErrorMessage(error)} />}
                <div className="flex flex-col gap-3 tablet-sm:flex-row">
                  <Button type="submit" isDisabled={pending} className={primaryButtonClassName}>
                    {pending ? 'Сохраняем…' : teamId === undefined ? 'Собрать команду' : 'Сохранить'}
                  </Button>
                  <Button type="button" isDisabled={pending} className={secondaryButtonClassName} onPress={onClose}>
                    Отмена
                  </Button>
                </div>
              </form>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};
