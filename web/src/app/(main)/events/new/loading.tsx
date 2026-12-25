import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас создания мероприятия: форма и боковая подсказка. */
const Loading = () => (
  <main role="status" aria-busy="true" aria-label="Загружаем форму мероприятия" className="sl-page sl-create-layout">
    <div className="flex min-w-0 flex-col gap-5">
      <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
      <Skeleton loading count={5} containerClassName="gap-4" className="h-14 w-full rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-32 w-full rounded-(--sl-radius-control)" />
    </div>
    <Skeleton loading className="h-64 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">Загружаем форму мероприятия…</span>
  </main>
);

export default Loading;
