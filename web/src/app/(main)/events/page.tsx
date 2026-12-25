import { getEventRoute } from '@/shared/lib/constants/routesEnum';
import { parseEventId } from '@/shared/lib/eventId';
import { EventsCalendar } from '@/widgets/events-calendar';
import { redirect } from 'next/navigation';

interface IPageProps {
  searchParams: Promise<{ eventId?: string | string[] }>;
}

export default async function Page({ searchParams }: IPageProps) {
  const { eventId } = await searchParams;
  const linkedEventId = parseEventId(eventId);
  if (linkedEventId !== undefined) redirect(getEventRoute(linkedEventId));
  return (
    <main className="sl-page mx-auto w-full max-w-6xl px-4 py-6 tablet-md:px-6 tablet-md:py-10">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight tablet-md:text-5xl">Найти активность</h1>
      </header>
      <EventsCalendar />
    </main>
  );
}
