import { StatusBadge } from '@/shared/ui/StatusBadge';
import { ShieldCheck } from '@gravity-ui/icons';
import { VERIFIED_ORGANIZATION_LABEL } from '../model/verified';

export interface IVerifiedOrganizationBadgeProps {
  size?: 'md' | 'lg';
  className?: string;
}

/** Значок «Проверенная организация»: иконка и текст, не только цвет. */
export const VerifiedOrganizationBadge = ({ size = 'md', className }: IVerifiedOrganizationBadgeProps) => (
  <StatusBadge tone="success" icon={ShieldCheck} size={size} className={className}>
    {VERIFIED_ORGANIZATION_LABEL}
  </StatusBadge>
);
