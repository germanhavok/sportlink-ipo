import { cn } from '@/shared/lib/cn';

/** Фокус по контракту дизайна: рамка толщиной `--sl-focus-width` цвета `--focus` с отступом `--sl-focus-offset`. */
export const focusRingClassName =
  'outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0';

const baseButtonClassName = cn(
  'inline-flex min-h-13 min-w-0 items-center justify-center gap-2 rounded-[15px] px-5 py-3 text-base font-semibold',
  'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
  focusRingClassName,
  'disabled:pointer-events-none disabled:opacity-50 data-[disabled=true]:opacity-50',
);

export const primaryButtonClassName = cn(
  baseButtonClassName,
  'bg-foreground text-background hover:bg-accent hover:text-accent-foreground',
);

export const secondaryButtonClassName = cn(
  baseButtonClassName,
  'border border-zinc-300 bg-background text-accent hover:border-accent hover:bg-zinc-100',
);

export const ghostButtonClassName = cn(
  baseButtonClassName,
  'bg-transparent px-4 text-foreground underline-offset-4 hover:bg-zinc-100 hover:underline',
);
