import getQueryClient from '@/app/_providers/_getQueryClient';
import { ORGANIZATIONS_PAGE_SIZE, parseOrganizationsListParams } from '@/features/organizations-search';
import { getPublicOrganizationsQueryOptions } from '@/shared/api/organizations/api/getPublicOrganizations';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { headers } from 'next/headers';
import OrganizationsPageContent from './_content';

interface IOrganizationsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const Page = async ({ searchParams }: IOrganizationsPageProps) => {
  const { search, page } = parseOrganizationsListParams(await searchParams);
  const content = <OrganizationsPageContent search={search} page={page} />;
  const pageHeaders = await headers();
  if (pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    getPublicOrganizationsQueryOptions(
      { search: search || undefined, page, limit: ORGANIZATIONS_PAGE_SIZE },
      { retry: false },
    ),
  );

  return <HydrationBoundary state={dehydrate(queryClient)}>{content}</HydrationBoundary>;
};

export default Page;
