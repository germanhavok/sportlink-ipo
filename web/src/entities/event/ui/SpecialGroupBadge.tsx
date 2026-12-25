import type { IEventSpecialGroupFields } from '@/shared/api/special-groups';

/** Adaptation describes the event and is visible to every visitor. */
export const SpecialGroupBadge = ({ event }: { event: Pick<IEventSpecialGroupFields, 'specialGroup'> }) => {
  const group = event.specialGroup;
  if (!group) return null;
  return (
    <span className="inline-flex max-w-full items-center self-start rounded-xl bg-accent/10 px-3 py-2 text-base font-medium break-words text-foreground">
      Подходит для: {group.name}
    </span>
  );
};
