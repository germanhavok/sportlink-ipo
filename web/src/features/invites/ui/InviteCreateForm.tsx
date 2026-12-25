'use client';

import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  getInviteCreateInitialValues,
  getInviteExpiryChoiceOptions,
  getInviteRoleOptions,
  getInviteTeamOptions,
  INVITE_ANY_CHOICE,
  INVITE_MAX_USES_OPTIONS,
  INVITE_USAGE_MULTI,
  INVITE_USAGE_OPTIONS,
  inviteCreateFormSchema,
  toCreateInviteRequest,
  type IInviteCreateFormValues,
  type IInviteEventSource,
} from '../model/inviteForm';
import { getInviteExpiryOptions, INVITE_LABEL_MAX_LENGTH, type ICreateInviteRequest } from '../model/invites';

export interface IInviteCreateFormProps {
  event: IInviteEventSource;
  /** Текущее время страницы: от него считаются готовые сроки. */
  now: Date;
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (request: ICreateInviteRequest) => void;
  onCancel: () => void;
  className?: string;
}

/** Параметры ссылки: для кого, команда и роль (если они есть), срок, одноразовая или на несколько человек. */
export const InviteCreateForm = ({
  event,
  now,
  isPending,
  errorMessage,
  onSubmit,
  onCancel,
  className,
}: IInviteCreateFormProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [hasEnded, setHasEnded] = useState(false);
  const form = useForm<IInviteCreateFormValues>({
    defaultValues: getInviteCreateInitialValues(event, now),
    resolver: zodResolver(inviteCreateFormSchema),
  });
  const [teamId, usage] = useWatch({ control: form.control, name: ['teamId', 'usage'] });

  useEffect(() => headingRef.current?.focus(), []);

  const teamOptions = getInviteTeamOptions(event);
  const roleOptions = getInviteRoleOptions(event, teamId);
  const expiryOptions = getInviteExpiryChoiceOptions(event, now);

  const submit = form.handleSubmit((values) => {
    const submittedAt = new Date();
    if (getInviteExpiryOptions(event, submittedAt).length === 0) return setHasEnded(true);
    onSubmit(toCreateInviteRequest(values, event, submittedAt));
  });

  return (
    <form
      noValidate
      aria-labelledby="invite-form-title"
      className={cn('flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 tablet-sm:p-5', className)}
      onSubmit={(submitEvent) => void submit(submitEvent)}
    >
      <h3
        id="invite-form-title"
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      >
        Новая ссылка
      </h3>
      {hasEnded && <ErrorAlert message="Мероприятие уже закончилось, ссылку создать нельзя" />}
      {errorMessage && <ErrorAlert message={errorMessage} />}

      <FormTextInput<IInviteCreateFormValues>
        name="label"
        control={form.control}
        label="Для кого (необязательно)"
        placeholder="Например, для Ивана"
        description={`Подпись увидит и приглашённый, до ${INVITE_LABEL_MAX_LENGTH} символов`}
        autoComplete="off"
        className="[&_input]:min-h-11"
      />

      {teamOptions.length > 0 && (
        <FormChoiceChips<IInviteCreateFormValues>
          mode="single"
          name="teamId"
          control={form.control}
          label="Команда"
          options={teamOptions}
          description="Приглашённый сразу попадёт в выбранную команду"
          // Роль принадлежит команде: при смене команды прежний выбор роли теряет смысл
          onFieldChange={(value) => {
            form.setValue('roleSlotId', INVITE_ANY_CHOICE);
            return value ?? undefined;
          }}
        />
      )}

      {roleOptions.length > 0 && (
        <FormChoiceChips<IInviteCreateFormValues>
          mode="single"
          name="roleSlotId"
          control={form.control}
          label="Роль"
          options={roleOptions}
          description="Занятая роль недоступна"
        />
      )}

      {expiryOptions.length > 0 && (
        <FormSegmented<IInviteCreateFormValues>
          name="expiry"
          control={form.control}
          label="Срок действия"
          options={expiryOptions}
        />
      )}

      <FormSegmented<IInviteCreateFormValues>
        name="usage"
        control={form.control}
        label="Сколько человек может записаться"
        options={INVITE_USAGE_OPTIONS}
      />

      {usage === INVITE_USAGE_MULTI && (
        <FormChoiceChips<IInviteCreateFormValues>
          mode="single"
          name="maxUses"
          control={form.control}
          label="Не больше человек"
          options={INVITE_MAX_USES_OPTIONS}
          description="Ссылка перестанет работать, когда запишется столько человек"
        />
      )}

      <div className="flex flex-col-reverse gap-3 tablet-sm:flex-row">
        <Button
          type="button"
          className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
          isDisabled={isPending}
          onPress={onCancel}
        >
          Отмена
        </Button>
        <Button type="submit" className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')} isPending={isPending}>
          {isPending ? 'Создаём…' : 'Создать ссылку'}
        </Button>
      </div>
    </form>
  );
};
