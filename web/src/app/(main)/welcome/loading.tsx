import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас приветствия после входа: заголовок и панель с выбором. */
const Loading = () => (
  <main role="status" aria-busy="true" aria-label="Загружаем страницу" className="sl-page sl-page--narrow">
    <div className="flex flex-col gap-5">
      <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-6 w-full max-w-lg rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
    </div>
    <span className="sr-only">Загружаем страницу…</span>
  </main>
);

export default Loading;
