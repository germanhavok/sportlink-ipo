'use client';

import { getPublicOrganizationsQueryOptions } from '@/shared/api/organizations/api/getPublicOrganizations';
import { ERoutesEnum, getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { useQuery } from '@tanstack/react-query';
import { getSportOrganizationsParams } from './_params';
import { SportSection, SportSectionEmpty, SportSectionError, SportSectionSkeleton } from './_section';

/** Одобренные организации, которые занимаются видом спорта. */
export const SportOrganizations = ({ sportId }: { sportId: number }) => {
  const { data, isPending, isError, error, refetch } = useQuery(
    getPublicOrganizationsQueryOptions(getSportOrganizationsParams(sportId)),
  );

  const renderBody = () => {
    if (isPending) {
      return <SportSectionSkeleton label="Загрузка организаций" />;
    }

    if (isError) {
      return (
        <SportSectionError title="Не удалось загрузить организации" error={error} onRetry={() => void refetch()} />
      );
    }

    if (data.items.length === 0) {
      return <SportSectionEmpty>Организаций, которые занимаются этим видом спорта, пока нет.</SportSectionEmpty>;
    }

    return (
      <ul className="grid grid-cols-1 gap-3 tablet-sm:grid-cols-2">
        {data.items.map((organization) => (
          <li key={organization.id}>
            <article className="flex h-full flex-col gap-1 rounded-xl bg-background p-5">
              <h3 className="text-body-large font-semibold text-foreground">
                <TransitionLink
                  href={getOrganizationRoute(organization.id)}
                  className="wrap-break-word underline-offset-4 hover:underline focus-visible:underline"
                >
                  {organization.name}
                </TransitionLink>
              </h3>
              {organization.city && <p className="text-base text-zinc-600">{organization.city}</p>}
            </article>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <SportSection title="Организации" allHref={ERoutesEnum.Organizations} allLabel="Все организации">
      {renderBody()}
    </SportSection>
  );
};
