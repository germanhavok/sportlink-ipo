import { MY_EVENT_SAVED_PARAM } from '@/shared/lib/constants/routesEnum';
import { parseEventId } from '@/shared/lib/eventId';
import { notFound } from 'next/navigation';
import ManageEventPageContent from './_content';

// Данные организатора требуют access-токен, который читается только на клиенте, поэтому серверного префетча нет
const Page = async ({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) => {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const eventId = parseEventId(id);

  if (eventId === undefined) notFound();

  return <ManageEventPageContent eventId={eventId} justSaved={query[MY_EVENT_SAVED_PARAM] === '1'} />;
};

export default Page;
