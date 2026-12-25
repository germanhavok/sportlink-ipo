import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас публикации: шапка автора, текст, фото и панель действий. */
const Loading = () => (
  <main role="status" aria-busy="true" aria-label="Загружаем публикацию" className="sl-page sl-page--narrow">
    <div className="sl-panel flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Skeleton loading circle width={48} height={48} className="size-12 shrink-0" />
        <Skeleton loading containerClassName="w-48" className="h-6 w-full rounded-(--sl-radius-control)" />
      </div>
      <Skeleton loading count={3} containerClassName="gap-2" className="h-5 w-full rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-72 w-full rounded-(--sl-radius-inner)" />
      <Skeleton loading className="h-10 w-full max-w-xs rounded-(--sl-radius-control)" />
    </div>
    <span className="sr-only">Загружаем публикацию…</span>
  </main>
);

export default Loading;
