import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас «Найти активность»: заголовок, панель фильтров, календарь и список встреч. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем мероприятия"
    className="sl-page mx-auto w-full max-w-6xl px-4 py-6 tablet-md:px-6 tablet-md:py-10"
  >
    <header className="mb-6">
      <Skeleton loading className="h-10 w-full max-w-md rounded-(--sl-radius-control) tablet-md:h-14" />
    </header>
    <div className="flex flex-col gap-5">
      <Skeleton loading className="h-14 w-full rounded-(--sl-radius-control)" />
      <div className="grid gap-5 tablet-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Skeleton loading className="h-96 w-full rounded-(--sl-radius-card)" />
        <Skeleton loading count={3} containerClassName="gap-4" className="h-32 w-full rounded-(--sl-radius-card)" />
      </div>
    </div>
    <span className="sr-only">Загружаем мероприятия…</span>
  </main>
);

export default Loading;
