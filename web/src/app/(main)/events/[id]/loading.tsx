import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас карточки мероприятия: ссылка назад, заголовок, обложка и два блока сведений. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем мероприятие"
    className="sl-page mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-6 w-40 rounded-(--sl-radius-control)" />
    <div className="flex flex-col gap-4">
      <Skeleton loading className="h-12 w-full max-w-2xl rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-6 w-full max-w-md rounded-(--sl-radius-control)" />
    </div>
    <div className="grid gap-6 tablet-lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <Skeleton loading className="h-72 w-full rounded-(--sl-radius-card)" />
        <Skeleton loading className="h-48 w-full rounded-(--sl-radius-card)" />
      </div>
      <Skeleton loading className="h-80 w-full rounded-(--sl-radius-card)" />
    </div>
    <span className="sr-only">Загружаем мероприятие…</span>
  </main>
);

export default Loading;
