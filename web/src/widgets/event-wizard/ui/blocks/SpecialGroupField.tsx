'use client';

import type { IEventWizardValues } from '@/features/event-wizard';
import { getSpecialGroupsQueryOptions } from '@/shared/api/special-groups';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { useQuery } from '@tanstack/react-query';
import { useController, type Control } from 'react-hook-form';

export const SpecialGroupField = ({ control }: { control: Control<IEventWizardValues> }) => {
  const groups = useQuery(getSpecialGroupsQueryOptions());
  const { field, fieldState } = useController({ control, name: 'specialGroupId' });
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-2 text-base font-medium">
        Подходит для… (необязательно)
        {groups.isPending ? (
          <div role="status" aria-label="Загружаем список групп">
            <Skeleton inline loading className="h-12 rounded-xl" />
            <span className="sr-only">Загружаем список групп…</span>
          </div>
        ) : (
          <select
            {...field}
            value={field.value ?? ''}
            disabled={groups.isError}
            onChange={(event) => field.onChange(event.target.value ? Number(event.target.value) : null)}
            className="min-h-12 w-full min-w-0 rounded-xl border border-zinc-300 bg-background px-3 text-base text-foreground focus:ring-2 focus:ring-accent"
          >
            <option value="">Без специальной пометки</option>
            {(groups.data ?? []).map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        )}
      </label>
      <p className="text-base text-zinc-600">
        Выберите одну группу, для которой адаптирована встреча. Мероприятие увидят все.
      </p>
      {fieldState.error && <p role="alert">{fieldState.error.message}</p>}
      {groups.isError && (
        <ErrorAlert title="Не удалось загрузить группы" message="Обновите страницу, чтобы выбрать группу." />
      )}
    </div>
  );
};
