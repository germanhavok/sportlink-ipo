import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас страницы организации: ссылка назад, бейдж, название и панель сведений. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем организацию"
    className="sl-page sl-page--narrow mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-6 w-44 rounded-(--sl-radius-control)" />
    <div className="flex flex-col items-start gap-3">
      <Skeleton loading className="h-8 w-40 rounded-(--sl-radius-control)" />
      <Skeleton loading containerClassName="w-full max-w-lg" className="h-12 w-full rounded-(--sl-radius-control)" />
    </div>
    <Skeleton loading className="h-80 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">Загружаем организацию…</span>
  </main>
);

export default Loading;
