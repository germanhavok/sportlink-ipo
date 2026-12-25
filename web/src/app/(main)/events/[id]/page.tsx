import getQueryClient from '@/app/_providers/_getQueryClient';
import { getApiErrorStatus } from '@/shared/api/errors';
import { getPublicEventQueryOptions, parseEventId } from '@/shared/api/getPublicEvent';
import { EHeadersEnum } from '@/shared/lib/constants/headersEnum';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import PublicEventPageContent from './_content';

interface IPublicEventPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ published?: string | string[] }>;
}

const DESCRIPTION_MAX_LENGTH = 200;

// staleTime > 0: generateMetadata и страница делят один QueryClient запроса, второй fetchQuery берёт кэш, а не ходит в сеть
const fetchEvent = (eventId: number) =>
  getQueryClient().fetchQuery(getPublicEventQueryOptions(eventId, { retry: false, staleTime: 30_000 }));

// Минута, а не миг: время на сервере и в гидратации совпадает, блоки «идёт» и «прошло» попадают в HTML
const getEventNow = (now = Date.now()) => new Date(Math.floor(now / 60_000) * 60_000).toISOString();

const isEventClosed = (status: string) => status === 'unpublished' || status === 'deleted';

const toDescription = (text: string) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > DESCRIPTION_MAX_LENGTH ? `${flat.slice(0, DESCRIPTION_MAX_LENGTH - 1).trimEnd()}…` : flat;
};

export const generateMetadata = async ({ params }: IPublicEventPageProps): Promise<Metadata> => {
  const eventId = parseEventId((await params).id);
  if (eventId === null) {
    return {};
  }

  try {
    const event = await fetchEvent(eventId);
    if (isEventClosed(event.status)) {
      return {};
    }
    const title = `${event.title} — SportLink`;
    const description = toDescription(event.description) || undefined;
    return {
      title,
      description,
      openGraph: { type: 'website', title, description, locale: 'ru_RU', siteName: 'SportLink' },
    };
  } catch {
    // 404 и сбои отдаёт сама страница; метаданные остаются общими
    return {};
  }
};

const Page = async ({ params, searchParams }: IPublicEventPageProps) => {
  const eventId = parseEventId((await params).id);
  if (eventId === null) {
    notFound();
  }

  const published = (await searchParams).published;
  const content = <PublicEventPageContent eventId={eventId} now={getEventNow()} publishedNotice={published === '1'} />;
  const pageHeaders = await headers();
  if (pageHeaders.get(EHeadersEnum.RequestedFromClient) === '1') {
    return content;
  }

  let isClosed = false;
  try {
    const event = await fetchEvent(eventId);
    // Сервер отдаёт снятое и удалённое как 404; статус проверяем и сами, чтобы закрытая карточка не попала в HTML
    isClosed = isEventClosed(event.status);
  } catch (error) {
    // Не найдено или не опубликовано — честный HTTP 404; прочие ошибки покажет клиент с кнопкой повтора
    isClosed = getApiErrorStatus(error) === 404;
  }
  if (isClosed) {
    notFound();
  }

  return <HydrationBoundary state={dehydrate(getQueryClient())}>{content}</HydrationBoundary>;
};

export default Page;
