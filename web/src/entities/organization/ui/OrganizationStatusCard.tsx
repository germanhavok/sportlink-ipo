import type { IOrganization } from '@/shared/api/organizations/model/types';
import { cn } from '@/shared/lib/cn';
import { EventTime } from '@/shared/ui/EventTime';
import { Alert } from '@heroui/react';
import { PropsWithChildren } from 'react';
import { getOrganizationStatusInfo, getRejectionReasonText } from '../model/status';

export interface IOrganizationStatusCardProps extends PropsWithChildren {
  organization: Pick<IOrganization, 'status' | 'rejectionReason' | 'reviewedAt'>;
  className?: string;
}

/** Крупная карточка статуса допуска: что значит статус, причина отказа и что делать дальше. */
export const OrganizationStatusCard = ({ organization, className, children }: IOrganizationStatusCardProps) => {
  const info = getOrganizationStatusInfo(organization.status);
  const reviewedAt = organization.status === 'pending' ? null : organization.reviewedAt;

  return (
    <Alert status={info.tone} className={cn('w-full items-start gap-4 p-5 tablet-md:p-6', className)}>
      <Alert.Indicator className="mt-1.5 shrink-0" />
      <Alert.Content className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-base text-zinc-600">Статус заявки</p>
          <h2 className="text-title font-semibold text-foreground">{info.title}</h2>
        </div>
        <p className="text-body-large text-foreground">{info.description}</p>
        {organization.status === 'rejected' && (
          <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
            <h3 className="text-base font-semibold text-foreground">Причина отказа</h3>
            <p className="text-body-large whitespace-pre-line wrap-break-word text-foreground">
              {getRejectionReasonText(organization.rejectionReason)}
            </p>
          </div>
        )}
        <p className="text-body-large text-foreground">
          <span className="font-semibold">Что делать дальше. </span>
          {info.nextStep}
        </p>
        {reviewedAt && (
          <p className="text-base text-zinc-600">
            Решение принято <EventTime startsAt={reviewedAt} mode="date" />
          </p>
        )}
        {children}
      </Alert.Content>
    </Alert>
  );
};
