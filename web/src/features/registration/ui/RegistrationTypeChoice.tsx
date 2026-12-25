import { cn } from '@/shared/lib/cn';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Person, Persons } from '@gravity-ui/icons';
import { ComponentType, SVGProps } from 'react';
import { getRegisterRoute, IRegistrationType } from '../model/registrationType';

interface IRegistrationOption {
  type: IRegistrationType;
  title: string;
  description: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const REGISTRATION_OPTIONS: IRegistrationOption[] = [
  {
    type: 'user',
    title: 'Я участник',
    description: 'Ищу компанию для спорта и хочу присоединяться к занятиям и мероприятиям.',
    Icon: Person,
  },
  {
    type: 'organization',
    title: 'Я представляю организацию',
    description:
      'Клуб, секция или сообщество: рассказываем о себе и публикуем мероприятия. Заявку проверит администратор.',
    Icon: Persons,
  },
];

export interface IRegistrationTypeChoiceProps {
  className?: string;
  returnTo?: string;
}

/** Предлагает выбрать тип аккаунта и сохраняет адрес возврата к исходному сценарию. */
export const RegistrationTypeChoice = ({ className, returnTo }: IRegistrationTypeChoiceProps) => {
  return (
    <ul className={cn('grid grid-cols-1 gap-4 tablet-md:grid-cols-2', className)}>
      {REGISTRATION_OPTIONS.map(({ type, title, description, Icon }) => (
        <li key={type}>
          <TransitionLink
            href={getRegisterRoute(type, returnTo)}
            className={cn(
              'flex h-full flex-col gap-3 rounded-xl border-2 border-border bg-surface p-5 tablet-md:p-6',
              'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
              'hover:border-accent focus-visible:border-accent outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0',
            )}
          >
            <Icon width={32} height={32} className="text-foreground" aria-hidden="true" />
            <span className="text-subtitle font-semibold text-foreground">{title}</span>
            <span className="text-body-large text-muted">{description}</span>
          </TransitionLink>
        </li>
      ))}
    </ul>
  );
};
