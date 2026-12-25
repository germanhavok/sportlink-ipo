import { Lock } from '@gravity-ui/icons';

export interface ILockedFieldProps {
  label: string;
  value: string;
}

/** Значение, заданное справочником: серое недоступное поле с замком — видно, но не меняется. */
export const LockedField = ({ label, value }: ILockedFieldProps) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-body-large text-zinc-600">{label}</span>
    <div className="flex min-h-12 cursor-not-allowed items-center justify-between gap-3 rounded-xl border-2 border-zinc-200 bg-zinc-100 px-4 py-2 text-zinc-600 select-none">
      <span className="min-w-0 text-base font-medium wrap-break-word">{value}</span>
      <Lock width={18} height={18} aria-hidden="true" className="shrink-0" />
    </div>
    <span className="text-base text-zinc-600">Задано справочником</span>
  </div>
);
