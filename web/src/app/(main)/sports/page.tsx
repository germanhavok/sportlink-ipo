import getQueryClient from '@/app/_providers/_getQueryClient';
import { parseSportsSearch } from '@/features/sports-search';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { headers } from 'next/headers';
import SportsPageContent from './_content';

interface ISportsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const Page = async ({ searchParams }: ISportsPageProps) => {
  const search = parseSportsSearch(await searchParams);
  const content = <SportsPageContent search={search} />;
  const pageHeaders = await headers();
  if (pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(getSportsQueryOptions(undefined, { retry: false }));

  return <HydrationBoundary state={dehydrate(queryClient)}>{content}</HydrationBoundary>;
};

export default Page;
