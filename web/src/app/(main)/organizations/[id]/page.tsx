import getQueryClient from '@/app/_providers/_getQueryClient';
import { parseOrganizationId } from '@/entities/organization/model/organizationId';
import { getApiErrorStatus } from '@/shared/api/errors';
import { getPublicOrganizationQueryOptions } from '@/shared/api/organizations/api/getPublicOrganization';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import PublicOrganizationPageContent from './_content';

interface IPublicOrganizationPageProps {
  params: Promise<{ id: string }>;
}

const Page = async ({ params }: IPublicOrganizationPageProps) => {
  const organizationId = parseOrganizationId((await params).id);
  if (organizationId === null) {
    notFound();
  }

  const content = <PublicOrganizationPageContent organizationId={organizationId} />;
  const pageHeaders = await headers();
  if (pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  const queryClient = getQueryClient();
  try {
    await queryClient.fetchQuery(getPublicOrganizationQueryOptions(organizationId, { retry: false }));
  } catch (error) {
    // Не найдена или не одобрена — честный HTTP 404; прочие ошибки покажет клиент с кнопкой повтора
    if (getApiErrorStatus(error) === 404) {
      notFound();
    }
  }

  return <HydrationBoundary state={dehydrate(queryClient)}>{content}</HydrationBoundary>;
};

export default Page;
