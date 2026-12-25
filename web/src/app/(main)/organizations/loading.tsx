import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас каталога организаций: заголовок, описание, поиск и сетка карточек. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем организации"
    className="sl-page mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <div className="flex flex-col gap-3">
      <Skeleton loading className="h-12 w-full max-w-sm rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-6 w-full max-w-2xl rounded-(--sl-radius-control)" />
    </div>
    <Skeleton loading className="h-14 w-full max-w-xl rounded-(--sl-radius-control)" />
    <div className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} loading className="h-44 w-full rounded-(--sl-radius-card)" />
      ))}
    </div>
    <span className="sr-only">Загружаем организации…</span>
  </main>
);

export default Loading;
