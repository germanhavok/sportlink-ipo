import { Skeleton } from '@/shared/ui/Skeleton';

/** Каркас регистрации: заголовок, пояснение и варианты выбора роли или поля формы. */
const Loading = () => (
  <main
    role="status"
    aria-busy="true"
    aria-label="Загружаем регистрацию"
    className="sl-page sl-page--narrow flex flex-col gap-6"
  >
    <div className="flex flex-col gap-3">
      <Skeleton loading className="h-12 w-full max-w-md rounded-(--sl-radius-control)" />
      <Skeleton loading className="h-6 w-full max-w-xl rounded-(--sl-radius-control)" />
    </div>
    <Skeleton loading count={2} containerClassName="gap-4" className="h-32 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">Загружаем регистрацию…</span>
  </main>
);

export default Loading;
