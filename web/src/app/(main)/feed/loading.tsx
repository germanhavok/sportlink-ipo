import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас раздела кабинета: боковое меню и область контента. */
const Loading = () => (
  <main role="status" aria-busy="true" aria-label="Загружаем ленту" className="sl-page sl-account-layout">
    <Skeleton loading className="h-72 w-full rounded-(--sl-radius-card)" />
    <div className="sl-account-content flex flex-col gap-5">
      <Skeleton loading className="h-32 w-full rounded-(--sl-radius-card)" />
      <Skeleton loading count={3} containerClassName="gap-4" className="h-56 w-full rounded-(--sl-radius-card)" />
    </div>
    <span className="sr-only">Загружаем ленту…</span>
  </main>
);

export default Loading;
