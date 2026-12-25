import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас страницы «Для вас»: заголовок, панель настроек и подборки карточек. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем подборку"
    className="sl-page flex flex-col gap-10 tablet-lg:gap-14"
  >
    <header className="flex flex-col gap-3">
      <Skeleton loading className="h-12 w-full max-w-xs rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-6 w-full max-w-xl rounded-(--sl-radius-control)" />
    </header>
    <Skeleton loading className="h-40 w-full rounded-(--sl-radius-card)" />
    <div className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} loading className="h-56 w-full rounded-(--sl-radius-card)" />
      ))}
    </div>
    <span className="sr-only">Загружаем подборку…</span>
  </main>
);

export default Loading;
