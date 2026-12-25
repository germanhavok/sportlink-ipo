import { fromZonedInput, toZonedInput } from '@/shared/lib/zoned-input';

/** Значения формы остаются строками до проверки и преобразования в API-запрос. */
export interface IEventEditorFormValues {
  specialGroupId: string;
  sportId: string;
  title: string;
  description: string;
  location: string;
  conditions: string;
  format: string;
  registrationMode: string;
  startsAt: string;
  endsAt: string;
  minParticipants: string;
  maxParticipants: string;
  skillLevel: string;
  hostName: string;
  minAge: string;
  maxAge: string;
}

export const eventEditorFormInitialValues: IEventEditorFormValues = {
  specialGroupId: '',
  sportId: '',
  title: '',
  description: '',
  location: '',
  conditions: '',
  format: '',
  registrationMode: '',
  startsAt: '',
  endsAt: '',
  minParticipants: '',
  maxParticipants: '',
  skillLevel: '',
  hostName: '',
  minAge: '',
  maxAge: '',
};

/** Переводит календарное время выбранного пояса в ISO без сдвига часов вручную. */
export const toIsoDateTime = fromZonedInput;

/** Возвращает datetime-local выбранного пояса без потери секунд и миллисекунд. */
export const fromIsoDateTime = toZonedInput;

/** Преобразует десятичное целое: пустое значение — null, невалидное или небезопасное — NaN. */
export const toOptionalInteger = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return Number.NaN;
  const number = Number(trimmed);
  return Number.isSafeInteger(number) ? number : Number.NaN;
};

export const fromOptionalInteger = (value: number | null | undefined): string => (value == null ? '' : String(value));
