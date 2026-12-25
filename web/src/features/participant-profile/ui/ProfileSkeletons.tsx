import { Skeleton } from '@/shared/ui/Skeleton';
import type { ReactNode } from 'react';

interface IPanelSkeletonProps {
  /** Содержимое раздела между описанием и кнопкой «Сохранить». */
  children: ReactNode;
}

/** Каркас раздела профиля: панель с заголовком, описанием, полями и кнопкой «Сохранить». */
const PanelSkeleton = ({ children }: IPanelSkeletonProps) => (
  <div className="sl-panel flex flex-col gap-5">
    <div className="flex flex-col gap-1">
      <Skeleton className="h-7 w-64 max-w-full rounded-lg" />
      <div className="flex max-w-prose flex-col gap-1">
        <Skeleton className="h-6 w-full rounded-lg" />
        <Skeleton className="h-6 w-2/3 rounded-lg" />
      </div>
    </div>
    {children}
    <Skeleton containerClassName="tablet-sm:w-40" className="h-13 w-full rounded-(--sl-radius-control)" />
  </div>
);

/** Ряд чипов выбора: подпись поля и переносимые плашки. */
const ChipsSkeleton = ({ count }: { count: number }) => (
  <div className="flex flex-col gap-3">
    <Skeleton className="h-5 w-32 rounded-lg" />
    <Skeleton inline count={count} className="h-12 min-w-28 rounded-2xl" containerClassName="flex-wrap gap-2" />
  </div>
);

/** Скелетон редактора «Настройки профиля»: пять разделов по размеру будущих форм, пока определяется пояс браузера. */
export const ProfileEditorSkeleton = () => (
  <div role="status" aria-label="Загружаем настройки профиля" className="flex flex-col gap-6">
    <span className="sr-only">Загружаем настройки профиля…</span>
    <div className="flex flex-col gap-6" aria-hidden="true">
      <PanelSkeleton>
        <div className="grid gap-4 tablet-md:grid-cols-2">
          {[0, 1].map((index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-5 w-24 rounded-lg" />
              <Skeleton className="h-13 w-full rounded-(--sl-radius-control)" />
            </div>
          ))}
        </div>
      </PanelSkeleton>
      <PanelSkeleton>
        <ChipsSkeleton count={8} />
      </PanelSkeleton>
      <PanelSkeleton>
        <ChipsSkeleton count={5} />
      </PanelSkeleton>
      <PanelSkeleton>
        <Skeleton className="h-13 w-full rounded-(--sl-radius-control) tablet-sm:max-w-md" />
      </PanelSkeleton>
      <PanelSkeleton>
        <Skeleton count={2} className="h-11 w-56 max-w-full rounded-lg" containerClassName="gap-2" />
      </PanelSkeleton>
    </div>
  </div>
);

/** Скелетон знакомства: карточка мастера (прогресс, вопрос, варианты, кнопки) и кнопка «Заполнить позже» под ней. */
export const OnboardingWizardSkeleton = () => (
  <div role="status" aria-label="Загружаем вопросы" className="flex flex-col gap-4">
    <span className="sr-only">Загружаем вопросы…</span>
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="flex flex-col gap-6 rounded-xl bg-background p-5 tablet-md:p-8">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-24 rounded-lg" />
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-3/4 max-w-full rounded-lg" />
          <Skeleton className="h-7 w-full max-w-prose rounded-lg" />
        </div>
        <ChipsSkeleton count={8} />
        <Skeleton
          inline
          count={2}
          className="h-13 w-full rounded-(--sl-radius-control) tablet-sm:w-36"
          containerClassName="gap-3 tablet-sm:justify-end"
        />
      </div>
      <div className="flex flex-col items-start gap-1 px-1">
        <Skeleton className="h-13 w-40 rounded-(--sl-radius-control)" />
        <Skeleton className="h-6 w-80 max-w-full rounded-lg" />
      </div>
    </div>
  </div>
);

interface IProfileQuestionSkeletonProps {
  label: string;
  /** Рисовать ряд кнопок: нужен, когда вместо всей формы ответа; внутри формы кнопки уже есть. */
  withActions?: boolean;
}

/** Скелетон одного вопроса в модалке: варианты ответа и (опционально) ряд кнопок. */
export const ProfileQuestionSkeleton = ({ label, withActions = false }: IProfileQuestionSkeletonProps) => (
  <div role="status" aria-label={label} className="flex flex-col gap-5">
    <span className="sr-only">{label}…</span>
    <div className="flex flex-col gap-5" aria-hidden="true">
      <ChipsSkeleton count={6} />
      {withActions && (
        <Skeleton
          inline
          count={2}
          className="h-13 w-full rounded-(--sl-radius-control) tablet-sm:w-36"
          containerClassName="gap-3"
        />
      )}
    </div>
  </div>
);
