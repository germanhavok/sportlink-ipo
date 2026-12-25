import { CUSTOM_SPORT_MARK, isCustomSport } from '@/entities/sport';
import type { IPublicOrganization } from '@/shared/api/organizations/model/types';
import { cn } from '@/shared/lib/cn';
import { getPhoneHref, getSafeExternalUrl } from '@/shared/lib/url';
import { Chip } from '@heroui/react';
import { ReactNode } from 'react';

export interface IOrganizationProfileDetailsProps {
  organization: Pick<
    IPublicOrganization,
    'description' | 'sports' | 'city' | 'contactEmail' | 'contactPhone' | 'website'
  >;
  /** Показывать незаполненные необязательные поля с пометкой «Не указано» (нужно в кабинете). */
  showEmptyFields?: boolean;
  className?: string;
}

interface IDetailsRowProps {
  term: string;
  children: ReactNode;
}

const DetailsRow = ({ term, children }: IDetailsRowProps) => (
  <div className="flex flex-col gap-1 tablet-md:grid tablet-md:grid-cols-[12rem_1fr] tablet-md:gap-6">
    <dt className="text-base font-semibold text-zinc-600">{term}</dt>
    <dd className="min-w-0 text-body-large text-foreground">{children}</dd>
  </div>
);

const EmptyValue = () => <span className="text-zinc-500">Не указано</span>;

const linkClassName = 'wrap-break-word text-foreground underline underline-offset-4 hover:text-zinc-600';

/** Описание, виды спорта и контакты организации — общий вид для кабинета и публичной страницы. */
export const OrganizationProfileDetails = ({
  organization,
  showEmptyFields = false,
  className,
}: IOrganizationProfileDetailsProps) => {
  const websiteHref = getSafeExternalUrl(organization.website);
  const phoneHref = getPhoneHref(organization.contactPhone);
  const hasContacts = Boolean(organization.contactEmail || organization.contactPhone || organization.website);

  return (
    <dl className={cn('flex flex-col gap-5', className)}>
      <DetailsRow term="Виды спорта">
        {organization.sports.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Виды спорта">
            {organization.sports.map((sport) => (
              <li key={sport.id}>
                <Chip size="lg" variant={isCustomSport(sport) ? 'tertiary' : 'secondary'}>
                  {sport.name}
                  {isCustomSport(sport) && <span className="text-zinc-600"> · {CUSTOM_SPORT_MARK}</span>}
                </Chip>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyValue />
        )}
      </DetailsRow>
      <DetailsRow term="Чем занимается">
        <p className="whitespace-pre-line wrap-break-word">{organization.description}</p>
      </DetailsRow>
      {(organization.city || showEmptyFields) && (
        <DetailsRow term="Город">{organization.city ?? <EmptyValue />}</DetailsRow>
      )}
      {(hasContacts || showEmptyFields) && (
        <DetailsRow term="Контакты">
          <ul className="flex flex-col gap-1">
            {(organization.contactEmail || showEmptyFields) && (
              <li>
                <span className="text-zinc-600">Эл. почта: </span>
                {organization.contactEmail ? (
                  <a className={linkClassName} href={`mailto:${organization.contactEmail}`}>
                    {organization.contactEmail}
                  </a>
                ) : (
                  <EmptyValue />
                )}
              </li>
            )}
            {(organization.contactPhone || showEmptyFields) && (
              <li>
                <span className="text-zinc-600">Телефон: </span>
                {organization.contactPhone && phoneHref ? (
                  <a className={linkClassName} href={phoneHref}>
                    {organization.contactPhone}
                  </a>
                ) : (
                  (organization.contactPhone ?? <EmptyValue />)
                )}
              </li>
            )}
            {(organization.website || showEmptyFields) && (
              <li>
                <span className="text-zinc-600">Сайт: </span>
                {organization.website && websiteHref ? (
                  <a
                    className={linkClassName}
                    href={websiteHref}
                    target="_blank"
                    rel="noopener noreferrer nofollow ugc"
                  >
                    {organization.website}
                    <span className="sr-only"> (откроется в новой вкладке)</span>
                  </a>
                ) : (
                  (organization.website ?? <EmptyValue />)
                )}
              </li>
            )}
          </ul>
        </DetailsRow>
      )}
    </dl>
  );
};
