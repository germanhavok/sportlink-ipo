import { EventEditorFormSkeleton } from '@/features/event-editor';
import { Skeleton } from '@/shared/ui/Skeleton';

interface IEventEditorWidgetSkeletonProps {
  /** Нужна ли строка пояснения под заголовком: у создания черновика она есть. */
  hasLead?: boolean;
}

/** Заготовка страницы редактора: заголовок и форма, пока проверяются аккаунт, мероприятие и справочник форматов. */
export const EventEditorWidgetSkeleton = ({ hasLead = false }: IEventEditorWidgetSkeletonProps) => (
  <div className="flex flex-col gap-6">
    <div role="status" aria-label="Загружаем заголовок редактора" className="flex flex-col gap-2">
      {!hasLead && <Skeleton className="h-5 w-32 rounded-md" />}
      <Skeleton className="h-9 w-72 max-w-full rounded-md" />
      {hasLead && <Skeleton className="h-6 w-full max-w-lg rounded-md" />}
    </div>
    <EventEditorFormSkeleton />
  </div>
);
