import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас каталога видов спорта: заголовок, описание и сетка карточек. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем виды спорта"
    className="sl-page mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 tablet-md:px-6 tablet-md:py-10"
  >
    <header className="flex flex-col gap-4">
      <Skeleton loading className="h-10 w-full max-w-md rounded-(--sl-radius-control) tablet-md:h-14" />
      <Skeleton loading className="h-6 w-full max-w-2xl rounded-(--sl-radius-control)" />
    </header>
    <div className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} loading className="h-40 w-full rounded-(--sl-radius-card)" />
      ))}
    </div>
    <span className="sr-only">Загружаем виды спорта…</span>
  </main>
);

export default Loading;
