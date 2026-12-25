'use client';

import { useAuthModalStore } from '@/features/auth-modal';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { ghostButtonClassName, primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';

export interface IRegistrationFormError {
  message: string;
  details: string[];
}

export interface IRegistrationSubmitSectionProps {
  formError?: IRegistrationFormError;
  isSubmitting: boolean;
  submitLabel: string;
  note?: string;
}

/** Низ формы регистрации: ошибка запроса, кнопка отправки и ссылка на вход для тех, у кого уже есть аккаунт. */
export const RegistrationSubmitSection = ({
  formError,
  isSubmitting,
  submitLabel,
  note,
}: IRegistrationSubmitSectionProps) => {
  const openAuthModal = useAuthModalStore((store) => store.open);

  return (
    <div className="flex flex-col gap-4">
      {formError && (
        <ErrorAlert title="Регистрация не завершена" message={formError.message} details={formError.details} />
      )}
      {note && <p className="text-base text-zinc-600">{note}</p>}
      <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-center">
        <Button
          type="submit"
          isPending={isSubmitting}
          className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
        >
          {isSubmitting ? 'Отправляем…' : submitLabel}
        </Button>
        <p className="flex flex-wrap items-center justify-center gap-1 text-base text-zinc-600 tablet-sm:justify-start">
          Уже есть аккаунт?
          <Button type="button" className={cn(ghostButtonClassName, 'h-10 px-2')} onPress={openAuthModal}>
            Войти
          </Button>
        </p>
      </div>
    </div>
  );
};
