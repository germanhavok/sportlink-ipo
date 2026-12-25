import type { IOrganization } from '@/shared/api/organizations/model/types';
import { cn } from '@/shared/lib/cn';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { getOrganizationStatusInfo, getRejectionReasonText } from '../model/status';

interface IOrganizationApplicationNoticeProps {
  organization: IOrganization;
}

/** Показывает владельцу неопубликованную заявку и путь к её статусу и исправлению в кабинете. */
export const OrganizationApplicationNotice = ({ organization }: IOrganizationApplicationNoticeProps) => {
  if (organization.status === 'approved') return null;

  const info = getOrganizationStatusInfo(organization.status);

  return (
    <section
      aria-label="Ваша заявка на регистрацию организации"
      className="rounded-xl border border-accent/30 bg-background p-4"
    >
      <h2 className="text-lg font-semibold text-foreground">{info.title}</h2>
      <p className="mt-1 text-base font-medium wrap-anywhere text-foreground">{organization.name}</p>
      <p className="mt-2 text-base text-zinc-700">
        {organization.status === 'pending'
          ? 'Заявка отправлена. Организация появится в каталоге после одобрения администратором.'
          : 'Организация пока не опубликована. Исправьте заявку в кабинете и отправьте её повторно.'}
      </p>
      {organization.status === 'rejected' && (
        <p className="mt-2 text-base whitespace-pre-line wrap-anywhere text-zinc-700">
          Причина отказа: {getRejectionReasonText(organization.rejectionReason)}
        </p>
      )}
      <TransitionLink href={ERoutesEnum.MyOrganization} className={cn(secondaryButtonClassName, 'mt-3 w-fit')}>
        {organization.status === 'pending' ? 'Посмотреть заявку' : 'Исправить заявку'}
      </TransitionLink>
    </section>
  );
};
