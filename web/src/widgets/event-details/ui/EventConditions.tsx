import type { IEventDto } from '@/entities/event';
import { cn } from '@/shared/lib/cn';
import { useId } from 'react';
import { getEventConditionItems, type IEventConditionItem } from '../model/eventDetails';

export interface IEventConditionsProps {
  event: IEventDto;
  className?: string;
}

const chipClassName = 'inline-flex min-h-8 items-center rounded-full bg-zinc-500/10 px-3 py-1 text-base';

const FACT_KEYS: IEventConditionItem['key'][] = ['level', 'age'];

/** Условия участия: уровень, возраст, что взять с собой, призы и текст условий; пустые части не показываются. */
export const EventConditions = ({ event, className }: IEventConditionsProps) => {
  const headingId = useId();
  const equipmentId = useId();
  const items = getEventConditionItems(event);
  const facts = items.filter((item) => FACT_KEYS.includes(item.key));
  const beginnerFriendly = items.find((item) => item.key === 'beginnerFriendly');
  const equipment = items.find((item) => item.key === 'equipment');
  const prizes = items.find((item) => item.key === 'prizes');
  const conditions = items.find((item) => item.key === 'conditions');

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-4', className)}>
      <h2 id={headingId} className="text-subtitle font-semibold text-foreground">
        Условия участия
      </h2>
      {facts.length > 0 && (
        <dl className="grid gap-3 tablet-md:grid-cols-2">
          {facts.map(({ key, label, value }) => (
            <div key={key} className="rounded-xl bg-zinc-500/5 p-4">
              <dt className="text-base text-muted">{label}</dt>
              <dd className="mt-1 break-words text-body-large font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {beginnerFriendly && (
        <p>
          <span className={cn(chipClassName, 'font-medium text-foreground')}>{beginnerFriendly.value}</span>
        </p>
      )}
      {equipment?.list && (
        <div className="flex flex-col gap-2">
          <h3 id={equipmentId} className="text-lg font-semibold text-foreground">
            Что взять с собой
          </h3>
          <ul aria-labelledby={equipmentId} className="flex flex-wrap gap-2 text-foreground">
            {equipment.list.map((item) => (
              <li key={item} className={cn(chipClassName, 'break-words')}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
      {prizes && (
        <div className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold text-foreground">{prizes.label}</h3>
          <p className="whitespace-pre-wrap break-words text-foreground">{prizes.value}</p>
        </div>
      )}
      {conditions && <p className="text-base whitespace-pre-wrap break-words text-muted">{conditions.value}</p>}
    </section>
  );
};
