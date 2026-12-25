import { parseReturnToPath, RETURN_TO_QUERY_PARAM } from '@/shared/lib/returnTo';
import WelcomePageContent from './_content';

interface IWelcomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Профиль читается с access-токеном, который доступен только на клиенте, поэтому серверного префетча нет
const Page = async ({ searchParams }: IWelcomePageProps) => {
  const params = await searchParams;
  return <WelcomePageContent returnTo={parseReturnToPath(params[RETURN_TO_QUERY_PARAM])} />;
};

export default Page;
