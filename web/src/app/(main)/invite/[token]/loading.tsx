import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас приглашения: заголовок и карточка с условиями и кнопкой. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем приглашение"
    className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-56 w-full rounded-(--sl-radius-card)" />
    <Skeleton loading className="h-12 w-48 rounded-(--sl-radius-control)" />
    <span className="sr-only">Загружаем приглашение…</span>
  </main>
);

export default Loading;
