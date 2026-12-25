import { parseEventId } from '@/shared/lib/eventId';
import { EventEditorWidget } from '@/widgets/event-editor';

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const eventId = parseEventId(id);

  return (
    <main className="sl-page sl-page--narrow mx-auto w-full px-4 py-8 tablet-md:px-6 tablet-md:py-12">
      {eventId !== undefined ? <EventEditorWidget eventId={eventId} /> : <InvalidEventId />}
    </main>
  );
};

const InvalidEventId = () => (
  <section className="flex flex-col items-start gap-4 rounded-xl bg-background p-6 tablet-md:p-8">
    <h1 className="text-title font-semibold text-foreground">Мероприятие не найдено</h1>
    <p className="max-w-prose text-body-large text-zinc-700">
      Ссылка на мероприятие повреждена. Откройте список своих мероприятий и выберите запись из него.
    </p>
  </section>
);

export default Page;
