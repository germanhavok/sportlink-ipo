import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас управления мероприятием: заголовок, действия и блоки участников. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем мероприятие"
    className="sl-page sl-page--narrow mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-6 w-48 rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-12 w-full max-w-lg rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-12 w-full max-w-xs rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-56 w-full rounded-(--sl-radius-card)" />
    <Skeleton loading className="h-56 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">Загружаем мероприятие…</span>
  </main>
);

export default Loading;
