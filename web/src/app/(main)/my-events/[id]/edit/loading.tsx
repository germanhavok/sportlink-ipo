import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас редактора мероприятия: заголовок и поля формы с исходными значениями. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем редактор мероприятия"
    className="sl-page sl-page--narrow mx-auto flex w-full flex-col gap-5 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
    <Skeleton loading count={5} containerClassName="gap-4" className="h-14 w-full rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-32 w-full rounded-(--sl-radius-control)" />
    <Skeleton loading className="h-12 w-48 rounded-(--sl-radius-control)" />
    <span className="sr-only">Загружаем редактор мероприятия…</span>
  </main>
);

export default Loading;
