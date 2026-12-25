import getQueryClient from '@/app/_providers/_getQueryClient';
import { parseRegistrationType, REGISTRATION_TYPE_QUERY_PARAM } from '@/features/registration';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { parseReturnToPath, RETURN_TO_QUERY_PARAM } from '@/shared/lib/returnTo';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { headers } from 'next/headers';
import RegisterPageContent from './_content';

interface IRegisterPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const Page = async ({ searchParams }: IRegisterPageProps) => {
  const params = await searchParams;
  const registrationType = parseRegistrationType(params[REGISTRATION_TYPE_QUERY_PARAM]);
  const returnTo = parseReturnToPath(params[RETURN_TO_QUERY_PARAM]);
  const content = <RegisterPageContent registrationType={registrationType} returnTo={returnTo} />;
  const pageHeaders = await headers();

  // Справочник видов спорта нужен только форме организации
  if (registrationType !== 'organization' || pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(getSportsQueryOptions(undefined, { retry: false }));

  return <HydrationBoundary state={dehydrate(queryClient)}>{content}</HydrationBoundary>;
};

export default Page;
