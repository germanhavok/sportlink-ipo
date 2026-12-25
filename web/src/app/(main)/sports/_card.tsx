import { EVENT_FORMAT_LABELS, LOCATION_TYPE_LABELS } from '@/entities/event';
import type { ISport } from '@/shared/api/sports/model/types';
import { getSportRoute } from '@/shared/lib/constants/routesEnum';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';

const TONES = 3;

const getFacts = ({ template, isPopular }: ISport, isMine: boolean): string[] =>
  [
    isMine ? 'Ваш вид спорта' : isPopular ? 'Популярное' : null,
    template.beginnerFriendly ? 'Для новичков' : null,
    template.locationType ? LOCATION_TYPE_LABELS[template.locationType] : null,
    template.durationMinutes ? `${template.durationMinutes} мин` : null,
    template.teamSize && template.teamSize > 1 ? `${template.teamSize} в команде` : null,
  ].filter((fact): fact is string => fact !== null);

interface ISportCardProps {
  sport: ISport;
  index: number;
  isMine: boolean;
}

/** Рендерит кликабельную карточку вида спорта с единственной ссылкой внутри заголовка для читалок экрана. */
export const SportCard = ({ sport, index, isMine }: ISportCardProps) => (
  <article className="sl-sport-card" data-tone={index % TONES}>
    <div className="flex items-start justify-between gap-3">
      <p className="sl-activity__sport min-w-0 text-sm">{EVENT_FORMAT_LABELS[sport.defaultFormat]}</p>
      <span className="sl-sport-card__arrow" aria-hidden="true">
        <ArrowRight width={20} height={20} />
      </span>
    </div>
    <h3 className="text-xl font-semibold leading-tight text-foreground wrap-break-word">
      <TransitionLink href={getSportRoute(sport.id)} className="outline-none after:absolute after:inset-0 after:z-10">
        {sport.name}
      </TransitionLink>
    </h3>
    <ul aria-label="Особенности" className="mt-auto flex flex-wrap gap-1.5">
      {getFacts(sport, isMine).map((fact) => (
        <li key={fact} className="rounded-full bg-zinc-100 px-3 py-1 text-sm text-zinc-700">
          {fact}
        </li>
      ))}
    </ul>
  </article>
);
