import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас раздела кабинета: боковое меню и область контента. */
const Loading = () => (
  <main role="status" aria-busy="true" aria-label="Загружаем ваши мероприятия" className="sl-page sl-account-layout">
    <Skeleton loading className="h-72 w-full rounded-(--sl-radius-card)" />
    <div className="sl-account-content flex flex-col gap-5">
      <Skeleton loading className="h-12 w-full max-w-sm rounded-(--sl-radius-control)" />
      <Skeleton loading count={3} containerClassName="gap-4" className="h-32 w-full rounded-(--sl-radius-card)" />
    </div>
    <span className="sr-only">Загружаем ваши мероприятия…</span>
  </main>
);

export default Loading;
