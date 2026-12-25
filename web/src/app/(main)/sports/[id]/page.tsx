import getQueryClient from '@/app/_providers/_getQueryClient';
import { getApiErrorStatus } from '@/shared/api/errors';
import { getSportQueryOptions, parseSportId } from '@/shared/api/sports/api/getSport';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import SportPageContent from './_content';

interface ISportPageProps {
  params: Promise<{ id: string }>;
}

const Page = async ({ params }: ISportPageProps) => {
  const sportId = parseSportId((await params).id);
  if (sportId === null) {
    notFound();
  }

  const content = <SportPageContent sportId={sportId} />;
  const pageHeaders = await headers();
  if (pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  const queryClient = getQueryClient();
  const [sportResult] = await Promise.allSettled([
    queryClient.fetchQuery(getSportQueryOptions(sportId, { retry: false })),
  ]);
  if (sportResult.status === 'rejected' && getApiErrorStatus(sportResult.reason) === 404) {
    notFound();
  }

  return <HydrationBoundary state={dehydrate(queryClient)}>{content}</HydrationBoundary>;
};

export default Page;
