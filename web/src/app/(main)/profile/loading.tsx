import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас раздела кабинета: боковое меню и область контента. */
const Loading = () => (
  <main role="status" aria-busy="true" aria-label="Загружаем профиль" className="sl-page sl-account-layout">
    <Skeleton loading className="h-72 w-full rounded-(--sl-radius-card)" />
    <div className="sl-account-content flex flex-col gap-5">
      <Skeleton loading className="h-12 w-full max-w-sm rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-40 w-full rounded-(--sl-radius-card)" />
      <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
    </div>
    <span className="sr-only">Загружаем профиль…</span>
  </main>
);

export default Loading;
