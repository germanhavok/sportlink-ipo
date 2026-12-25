'use client';

import { cn } from '@/shared/lib/cn';
import { addDays, formatDateRu, inOneWeek, TIME_STEP_MINUTES, timeToMinutes } from '@/shared/lib/datetime';
import { formatDateTime, getBrowserTimeZone } from '@/shared/lib/event-time';
import { fromZonedInput, getZonedDateTime, getZonedQuickDates, getZonedTimeSlots } from '@/shared/lib/zoned-input';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { IFormField } from '@/shared/ui/form/model/types';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Calendar as CalendarIcon } from '@gravity-ui/icons';
import {
  Button,
  Calendar,
  Description,
  Label,
  ListBox,
  Popover,
  Select,
  ToggleButton,
  ToggleButtonGroup,
} from '@heroui/react';
import { CalendarDate } from '@internationalized/date';
import { useId, useSyncExternalStore } from 'react';
import { I18nProvider } from 'react-aria-components';
import { FieldValues, useController } from 'react-hook-form';

const DEFAULT_TIME = '10:00';
const OTHER_DATE_KEY = 'other';

export interface IFormDateTimeProps<V extends FieldValues> extends IFormField<V, string> {
  label?: string;
  description?: string;
  /** Запретить прошлое: нельзя выбрать дату раньше сегодняшней и время, которое уже прошло. */
  minNow?: boolean;
  /** Шаг списка времени в минутах. */
  timeStep?: number;
  timeZone?: string;
  className?: string;
}

const subscribeToMinute = (notify: () => void) => {
  const id = window.setInterval(notify, 60_000);
  return () => window.clearInterval(id);
};
const getMinuteStamp = () => Math.floor(Date.now() / 60_000) * 60_000;
// На сервере «сейчас» неизвестно (и расходилось бы с клиентом), поэтому зависящие от него части рисуются после гидратации.
const getServerStamp = () => 0;

const toCalendarDate = (date: string): CalendarDate => {
  const [year, month, day] = date.split('-').map(Number);
  return new CalendarDate(year, month, day);
};

/**
 * Поле RHF «Когда»: быстрые кнопки даты, календарь, время списком с шагом 15 минут.
 * Значение формы — ISO-строка момента времени; дата и часы вводятся в поясе пользователя, пустая строка — «не выбрано».
 */
const FormDateTimeContent = <V extends FieldValues>({
  name,
  control,
  defaultValue,
  disabled,
  shouldUnregister,
  label,
  description,
  minNow,
  timeStep = TIME_STEP_MINUTES,
  timeZone = getBrowserTimeZone(),
  onFieldChange,
  className,
}: IFormDateTimeProps<V>) => {
  const { field, fieldState, formState } = useController({ name, control, defaultValue, disabled, shouldUnregister });
  const nowStamp = useSyncExternalStore(subscribeToMinute, getMinuteStamp, getServerStamp);
  const labelId = useId();
  const timeLabelId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const isDisabled = formState.isSubmitting || field.disabled;
  const fieldError = fieldState.isTouched || formState.isSubmitted ? fieldState.error?.message : undefined;
  const describedBy = [description ? descriptionId : null, fieldError ? errorId : null].filter(Boolean).join(' ');

  const now = nowStamp === 0 ? null : new Date(nowStamp);
  const today = now ? (getZonedDateTime(now, timeZone)?.date ?? null) : null;
  const selected = getZonedDateTime(typeof field.value === 'string' ? field.value : null, timeZone);
  const todayHasSlots =
    !minNow || !now || !today || getZonedTimeSlots({ step: timeStep, date: today, now, minNow }, timeZone).length > 0;
  // Поздно вечером с minNow на сегодня уже нет времени — «Сегодня» не предлагаем.
  const quickDates = (now ? getZonedQuickDates(now, timeZone) : []).filter(
    (quick) => todayHasSlots || quick.date !== today,
  );
  const quickMatch = quickDates.find((quick) => quick.date === selected?.date);
  const dateKey = selected ? (quickMatch?.key ?? OTHER_DATE_KEY) : null;
  const timeSlots = getZonedTimeSlots(
    { step: timeStep, date: selected?.date, now: now ?? undefined, minNow },
    timeZone,
  );
  // Время вне сетки (из defaultValue или уже прошедшее) всё равно показываем выбранным, а не пустым полем.
  const timeOptions = selected && !timeSlots.includes(selected.time) ? [...timeSlots, selected.time].sort() : timeSlots;
  const pickedTime = selected ? selected.time : null;
  const moscowNow = now ? getZonedDateTime(now, timeZone)?.time : null;
  const nextWeek = today ? inOneWeek(today) : null;

  const commit = (date: string, time: string) => {
    const iso = fromZonedInput(`${date}T${time}`, timeZone);
    if (iso === null) {
      return;
    }
    onFieldChange?.(iso);
    field.onChange(iso);
  };

  /** Время для новой даты: прежнее, если оно ещё не прошло, иначе 10:00 или ближайшее будущее время сетки. */
  const timeForDate = (date: string): string => {
    const wanted = selected?.time ?? DEFAULT_TIME;
    const slots = getZonedTimeSlots({ step: timeStep, date, now: now ?? undefined, minNow }, timeZone);
    if (slots.includes(wanted)) {
      return wanted;
    }
    return slots.find((slot) => (timeToMinutes(slot) ?? 0) >= (timeToMinutes(wanted) ?? 0)) ?? slots[0] ?? wanted;
  };

  const chooseDate = (date: string) => {
    if (minNow && today && date < today) {
      return;
    }
    if (minNow && getZonedTimeSlots({ step: timeStep, date, now: now ?? undefined, minNow }, timeZone).length === 0) {
      return;
    }
    commit(date, timeForDate(date));
  };

  const calendarValue = selected ? toCalendarDate(selected.date) : null;
  const firstDay = todayHasSlots ? today : today && addDays(today, 1);
  const minValue = minNow && firstDay ? toCalendarDate(firstDay) : undefined;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {label && (
        <Label id={labelId} className="text-body-large">
          {label}
        </Label>
      )}

      <div role="group" aria-labelledby={label ? labelId : undefined} aria-describedby={describedBy || undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleButtonGroup
            isDetached
            selectionMode="single"
            aria-label="Быстрый выбор даты"
            isDisabled={isDisabled}
            selectedKeys={dateKey && dateKey !== OTHER_DATE_KEY ? [dateKey] : []}
            onSelectionChange={(keys) => {
              const [key] = [...keys];
              const quick = quickDates.find((item) => item.key === key);
              if (quick) {
                chooseDate(quick.date);
              }
            }}
            className="flex-wrap"
          >
            {quickDates.map((quick) => (
              <ToggleButton key={quick.key} id={quick.key} className="min-h-11 px-4 text-body-large">
                {quick.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <Popover>
            <Button
              ref={field.ref}
              variant={dateKey === OTHER_DATE_KEY ? 'primary' : 'secondary'}
              className="min-h-11 px-4 text-body-large"
              isDisabled={isDisabled || now === null}
              onBlur={field.onBlur}
            >
              <CalendarIcon aria-hidden />
              Другая дата
            </Button>
            <Popover.Content>
              <Popover.Dialog className="p-3" aria-label="Выбор даты">
                <I18nProvider locale="ru-RU">
                  <Calendar
                    aria-label="Дата мероприятия"
                    value={calendarValue}
                    minValue={minValue}
                    onChange={(value) =>
                      chooseDate(
                        `${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`,
                      )
                    }
                  >
                    <Calendar.Header>
                      <Calendar.NavButton slot="previous" />
                      <Calendar.Heading />
                      <Calendar.NavButton slot="next" />
                    </Calendar.Header>
                    <Calendar.Grid>
                      <Calendar.GridHeader>
                        {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                      </Calendar.GridHeader>
                      <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
                    </Calendar.Grid>
                  </Calendar>
                </I18nProvider>
                {nextWeek && (
                  <Button variant="ghost" className="mt-2 min-h-11 w-full" onPress={() => chooseDate(nextWeek)}>
                    Через неделю: {formatDateRu(nextWeek)}
                  </Button>
                )}
              </Popover.Dialog>
            </Popover.Content>
          </Popover>
        </div>

        <Select
          className="mt-3 w-full tablet-sm:max-w-60"
          placeholder={selected ? 'Выберите время' : 'Сначала выберите дату'}
          aria-label="Время начала"
          aria-labelledby={timeLabelId}
          isDisabled={isDisabled || !selected}
          value={pickedTime}
          onChange={(key) => {
            if (selected && typeof key === 'string') {
              commit(selected.date, key);
            }
          }}
          onBlur={field.onBlur}
        >
          <Label id={timeLabelId} className="text-zinc-600">
            Время начала
          </Label>
          <Select.Trigger className="min-h-11 text-body-large">
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox aria-label="Время начала">
              {timeOptions.map((slot) => (
                <ListBox.Item key={slot} id={slot} textValue={slot} className="min-h-11 text-body-large">
                  {slot}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>

      {selected && (
        <p className="text-body-large font-medium" aria-live="polite">
          {formatDateTime(field.value, { timeZone })}
        </p>
      )}
      {moscowNow && (
        <p className="text-sm text-zinc-600">{`Время вводится в вашем часовом поясе. Сейчас ${moscowNow}.`}</p>
      )}
      {description && (
        <Description id={descriptionId} className="text-zinc-600">
          {description}
        </Description>
      )}
      {fieldError && (
        <p id={errorId} role="alert" className="text-sm text-foreground-error">
          {fieldError}
        </p>
      )}
    </div>
  );
};

/** Показывает поле даты после гидратации, когда можно определить местный пояс пользователя, и когда значение загружено. */
export const FormDateTime = <V extends FieldValues>(props: IFormDateTimeProps<V>) => {
  const timeZone = useBrowserTimeZone();
  return timeZone && !props.isLoading ? (
    <FormDateTimeContent {...props} timeZone={props.timeZone ?? timeZone} />
  ) : (
    <div role="status" aria-label="Уточняем местное время" className={cn('flex flex-col gap-3', props.className)}>
      {props.label && <Skeleton className="h-6 w-40 rounded-(--sl-radius-control)" containerClassName="max-w-full" />}
      <Skeleton
        inline
        count={3}
        className="h-11 min-w-24 rounded-(--sl-radius-control)"
        containerClassName="flex-wrap gap-2"
      />
      <Skeleton className="h-12 w-full rounded-(--sl-radius-control)" containerClassName="w-full tablet-sm:max-w-60" />
      <span className="sr-only">Уточняем местное время</span>
    </div>
  );
};
