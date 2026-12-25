import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас терминологии вида спорта: ссылка назад, заголовок и список терминов. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем терминологию"
    className="sl-page sl-page--narrow mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-6 w-56 rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
    <Skeleton loading count={3} containerClassName="gap-4" className="h-24 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">Загружаем терминологию…</span>
  </main>
);

export default Loading;
