'use client';

import type { IProfile } from '@/shared/api/profile/model/types';
import { getSpecialGroupsQueryOptions } from '@/shared/api/special-groups';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useProfileMutations } from '../model/useProfileMutations';
import { useSectionSave } from '../model/useSectionSave';
import { ProfileSection } from './ProfileSection';

interface ISpecialGroupsValues {
  groupIds: string[];
}

const title = 'Показывать мне мероприятия, адаптированные для…';
const description =
  'Можно выбрать несколько групп или ничего не выбирать. Эту настройку видите только вы: её нет в публичном профиле, на главной и у организаторов. Подходящие мероприятия будут выше в рекомендациях. Остальные мероприятия тоже останутся доступны.';

/** Заглушка списка групп: подпись, чипы с пояснением и ряд кнопок по размеру будущей формы. */
const GroupsSkeleton = () => (
  <div role="status" aria-label="Загружаем список групп" className="flex flex-col gap-5">
    <span className="sr-only">Загружаем список групп…</span>
    <div className="flex flex-col gap-3">
      <Skeleton className="h-5 rounded-(--sl-radius-control)" width="14rem" />
      <Skeleton inline count={4} className="h-18 min-w-56 rounded-2xl" containerClassName="flex-wrap gap-2" />
      <Skeleton className="h-5 rounded-(--sl-radius-control)" width="20rem" />
    </div>
    <Skeleton
      inline
      count={2}
      className="h-12 rounded-(--sl-radius-control)"
      containerClassName="gap-3 tablet-sm:max-w-md"
    />
  </div>
);

/** Только личные настройки: не используется в публичном профиле и подборе участников. */
export const SpecialGroupsSection = ({ profile }: { profile: IProfile }) => {
  const groups = useQuery(getSpecialGroupsQueryOptions());
  const { updateProfile } = useProfileMutations();
  const savedIds = profile.preferredSpecialGroupIds ?? [];
  const savedKey = savedIds.join(',');
  const form = useForm<ISpecialGroupsValues>({
    defaultValues: { groupIds: savedIds.map(String) },
  });
  const { isDirty } = form.formState;
  const { reset } = form;

  useEffect(() => {
    if (!isDirty) {
      reset({ groupIds: savedKey ? savedKey.split(',') : [] });
    }
  }, [savedKey, isDirty, reset]);

  const section = useSectionSave(form, (values) =>
    updateProfile({ preferredSpecialGroupIds: values.groupIds.map(Number) }),
  );

  if (groups.isPending || (groups.isError && !groups.data)) {
    return (
      <section className="sl-panel flex flex-col gap-4" aria-label={title}>
        <h2 className="text-subtitle font-semibold text-foreground">{title}</h2>
        <p className="max-w-prose text-body-large text-zinc-700">{description}</p>
        {groups.isPending ? (
          <GroupsSkeleton />
        ) : (
          <>
            <ErrorAlert message="Не удалось загрузить список групп. Ваши сохранённые настройки остаются прежними." />
            <Button
              type="button"
              className={secondaryButtonClassName}
              isPending={groups.isFetching}
              onPress={() => void groups.refetch()}
            >
              Попробовать снова
            </Button>
          </>
        )}
      </section>
    );
  }

  const activeGroups = groups.data ?? [];
  // Публичный справочник не возвращает архивные группы. Не теряем уже сохранённые ids
  // при выборе другой группы и даём возможность явно убрать прежнюю настройку.
  const unavailableIds = savedIds.filter((id) => !activeGroups.some((group) => group.id === id));
  const options = [
    ...activeGroups.map((group) => ({
      value: String(group.id),
      label: group.name,
      description: group.description,
    })),
    ...unavailableIds.map((id) => ({
      value: String(id),
      label: `Ранее выбранная группа №${id}`,
      description: 'Группа в архиве. Можно оставить выбор или снять его.',
    })),
  ];

  return (
    <ProfileSection
      title={title}
      description={description}
      {...section}
      actions={
        <Button
          type="button"
          className={secondaryButtonClassName}
          isDisabled={section.isSubmitting}
          onPress={() => form.setValue('groupIds', [], { shouldDirty: true })}
        >
          Снять все отметки
        </Button>
      }
    >
      {options.length > 0 ? (
        <FormChoiceChips<ISpecialGroupsValues>
          mode="multiple"
          name="groupIds"
          control={form.control}
          label="Для кого адаптированы мероприятия"
          description="После выбора или снятия отметок нажмите «Сохранить»."
          options={options}
        />
      ) : (
        <p className="text-body-large text-zinc-700">Список групп пока пуст — загляните позже.</p>
      )}
    </ProfileSection>
  );
};
