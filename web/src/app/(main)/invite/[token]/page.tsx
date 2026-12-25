import getQueryClient from '@/app/_providers/_getQueryClient';
import { getInviteQueryOptions } from '@/shared/api/invites/api/getInvite';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import InvitePageContent from './_content';

interface IInvitePageProps {
  params: Promise<{ token: string }>;
}

// Личная ссылка не должна попадать в поисковую выдачу
const ROBOTS = { index: false, follow: false };

// staleTime > 0: generateMetadata и страница делят один QueryClient запроса, второй fetchQuery берёт кэш, а не ходит в сеть
const fetchInvite = (token: string) =>
  getQueryClient().fetchQuery({ ...getInviteQueryOptions(token), retry: false, staleTime: 30_000 });

export const generateMetadata = async ({ params }: IInvitePageProps): Promise<Metadata> => {
  const { token } = await params;

  try {
    const preview = await fetchInvite(token);
    return { title: preview ? `Приглашение: ${preview.event.title}` : 'Приглашение', robots: ROBOTS };
  } catch {
    // Сбой сети или сервера отдаёт сама страница; метаданные остаются общими
    return { title: 'Приглашение', robots: ROBOTS };
  }
};

const Page = async ({ params }: IInvitePageProps) => {
  const { token } = await params;
  const content = <InvitePageContent token={token} />;
  const pageHeaders = await headers();
  if (pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  // Неизвестный токен — не 404-страница, а понятное состояние внутри контента; сбой префетча покажет клиент с повтором
  await fetchInvite(token).catch(() => undefined);

  return <HydrationBoundary state={dehydrate(getQueryClient())}>{content}</HydrationBoundary>;
};

export default Page;
