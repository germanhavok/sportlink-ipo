import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас страницы вида спорта: ссылка назад, название, кнопка терминологии и блоки мероприятий. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем вид спорта"
    className="sl-page mx-auto flex w-full flex-col gap-6 px-4 py-8 tablet-md:px-6 tablet-md:py-12"
  >
    <Skeleton loading className="h-6 w-40 rounded-(--sl-radius-control)" />
    <div className="flex flex-col items-start gap-4">
      <Skeleton loading containerClassName="w-full max-w-md" className="h-12 w-full rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-12 w-48 rounded-(--sl-radius-control)" />
    </div>
    <div className="grid gap-5 tablet-md:grid-cols-2 tablet-lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} loading className="h-44 w-full rounded-(--sl-radius-card)" />
      ))}
    </div>
    <span className="sr-only">Загружаем вид спорта…</span>
  </main>
);

export default Loading;
