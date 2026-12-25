'use client';

import { cn } from '@/shared/lib/cn';
import { Eye } from '@gravity-ui/icons';
import { Drawer } from '@heroui/react';
import { useId } from 'react';
import { IAccessibilitySettings } from '../model/settings';
import { useAccessibilityStore } from '../model/store';

const themes = [
  { value: 'default', label: 'Обычная' },
  { value: 'light', label: 'Контрастная светлая' },
  { value: 'dark', label: 'Контрастная тёмная' },
  { value: 'beige', label: 'Комфортная бежевая' },
] satisfies { value: IAccessibilitySettings['theme']; label: string }[];

const intervals = [
  { value: 'normal', label: 'Обычный' },
  { value: 'increased', label: 'Увеличенный' },
  { value: 'large', label: 'Большой' },
] satisfies { value: IAccessibilitySettings['lineHeight']; label: string }[];

const imageModes = [
  { value: 'show', label: 'Показывать' },
  { value: 'grayscale', label: 'Чёрно-белые' },
  { value: 'hidden', label: 'Скрывать' },
] satisfies { value: IAccessibilitySettings['images']; label: string }[];

interface ISettingsGroupProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Рендерит подписанную группу вариантов с нативным управлением стрелками и видимым фокусом. */
const SettingsGroup = <T extends string>({ label, value, options, onChange }: ISettingsGroupProps<T>) => {
  const name = useId();

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-current px-3 py-2 has-checked:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-current"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="size-5 shrink-0 accent-current"
            />
            <span className="min-w-0 wrap-break-word">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

/** Открывает справа настройки доступности; HeroUI удерживает фокус в панели и возвращает его на кнопку. */
export const AccessibilitySettingsButton = ({ className }: { className?: string }) => {
  const settings = useAccessibilityStore((state) => state.settings);
  const update = useAccessibilityStore((state) => state.update);
  const reset = useAccessibilityStore((state) => state.reset);

  return (
    <Drawer.Root>
      <Drawer.Trigger
        className={cn(
          'sl-a11y-trigger inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-current px-3 py-2 text-left text-sm font-semibold whitespace-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current',
          className,
        )}
      >
        <Eye aria-hidden="true" className="size-5 shrink-0" />
        <span>Версия для слабовидящих</span>
      </Drawer.Trigger>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog className="flex h-full min-h-0 w-90 min-w-0 max-w-full flex-col bg-background p-0 text-foreground">
            <Drawer.Header className="relative shrink-0 p-5 pr-16">
              <Drawer.Heading className="text-xl font-semibold">Версия для слабовидящих</Drawer.Heading>
              <Drawer.CloseTrigger
                autoFocus
                aria-label="Закрыть настройки доступности"
                className="end-2 top-2 size-11 min-w-11"
              />
            </Drawer.Header>
            <Drawer.Body className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
              <SettingsGroup
                label="Цветовая тема"
                value={settings.theme}
                options={themes}
                onChange={(theme) => update({ theme })}
              />
              <SettingsGroup
                label="Межстрочный интервал"
                value={settings.lineHeight}
                options={intervals}
                onChange={(lineHeight) => update({ lineHeight })}
              />
              <SettingsGroup
                label="Межбуквенный интервал"
                value={settings.letterSpacing}
                options={intervals}
                onChange={(letterSpacing) => update({ letterSpacing })}
              />
              <SettingsGroup
                label="Изображения"
                value={settings.images}
                options={imageModes}
                onChange={(images) => update({ images })}
              />
            </Drawer.Body>
            <Drawer.Footer className="shrink-0 border-t border-current p-5">
              <button
                type="button"
                onClick={reset}
                className="min-h-11 w-full rounded-xl border border-current px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              >
                Сбросить настройки
              </button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer.Root>
  );
};
