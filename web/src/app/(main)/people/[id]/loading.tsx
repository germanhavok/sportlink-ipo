import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас публичной страницы человека: ссылка назад, шапка с именем и публикации. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем профиль"
    className="sl-page sl-page--narrow flex w-full min-w-0 flex-col gap-6"
  >
    <Skeleton loading className="h-6 w-32 rounded-(--sl-radius-control)" />
    <div className="sl-panel flex min-w-0 flex-col gap-3">
      <Skeleton loading className="h-5 w-40 rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
    </div>
    <Skeleton loading count={2} containerClassName="gap-4" className="h-56 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">Загружаем профиль…</span>
  </main>
);

export default Loading;
