'use client';

import { OrganizationProfileDetails, VerifiedOrganizationBadge } from '@/entities/organization';
import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';
import { getPublicOrganizationQueryOptions } from '@/shared/api/organizations/api/getPublicOrganization';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { PageMessage } from '@/shared/ui/PageMessage';
import { Skeleton } from '@/shared/ui/Skeleton';
import { primaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { AuthorPosts } from '@/widgets/author-posts';
import { OrganizationEventsSection } from '@/widgets/organization-events';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { OrganizationNotFoundMessage } from './_notFoundMessage';

export interface IPublicOrganizationPageContentProps {
  organizationId: number;
}

const PublicOrganizationPageContent = ({ organizationId }: IPublicOrganizationPageContentProps) => {
  const {
    data: organization,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery(getPublicOrganizationQueryOptions(organizationId));

  const renderContent = () => {
    if (isPending) {
      return (
        <div className="flex flex-col gap-4" role="status" aria-busy="true" aria-label="Загрузка страницы организации">
          <Skeleton loading className="h-10 w-2/3 rounded-lg" />
          <Skeleton loading className="h-80 w-full rounded-xl" />
        </div>
      );
    }

    if (isError) {
      if (getApiErrorStatus(error) === 404) {
        return <OrganizationNotFoundMessage />;
      }

      return (
        <PageMessage title="Страница организации" description="Не получилось загрузить данные.">
          <div className="flex w-full flex-col items-start gap-4">
            <ErrorAlert message={getApiErrorMessage(error)} />
            <Button type="button" className={primaryButtonClassName} onPress={() => void refetch()}>
              Попробовать ещё раз
            </Button>
          </div>
        </PageMessage>
      );
    }

    return (
      <article className="flex flex-col gap-6">
        <header className="flex flex-col items-start gap-3">
          {/* Публичная страница открывается только у одобренной организации (иначе 404). */}
          <VerifiedOrganizationBadge size="lg" />
          <h1 className="text-title font-semibold wrap-break-word text-foreground">{organization.name}</h1>
        </header>
        <div className="rounded-xl bg-background p-5 tablet-md:p-8">
          <OrganizationProfileDetails organization={organization} />
        </div>
        <OrganizationEventsSection organizationId={organization.id} organizationApproved />
        <AuthorPosts
          author={{
            id: organization.authorUserId,
            name: organization.name,
            kind: 'organization',
            organizationId: organization.id,
            profileUrl: `/organizations/${organization.id}`,
          }}
        />
      </article>
    );
  };

  return (
    <main className="sl-page sl-page--narrow mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12">
      <TransitionLink
        href={ERoutesEnum.Organizations}
        className="inline-flex w-fit items-center gap-2 text-base font-medium text-foreground underline-offset-4 hover:underline"
      >
        <ArrowLeft width={18} height={18} aria-hidden="true" />
        Все организации
      </TransitionLink>
      {renderContent()}
    </main>
  );
};

export default PublicOrganizationPageContent;
