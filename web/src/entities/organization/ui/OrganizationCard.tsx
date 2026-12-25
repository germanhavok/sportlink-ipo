import type { IPublicOrganization } from '@/shared/api/organizations/model/types';
import { cn } from '@/shared/lib/cn';
import { getOrganizationRoute } from '@/shared/lib/constants/routesEnum';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { ArrowRight } from '@gravity-ui/icons';

/** Сколько видов спорта показывать на карточке; остальные сворачиваются в «+N». */
const MAX_VISIBLE_SPORTS = 4;
/** Число оттенков пятна в углу карточки (`data-tone` в `sportlink.css`). */
const TONES = 3;

export interface IOrganizationCardProps {
  organization: Pick<IPublicOrganization, 'id' | 'name' | 'description' | 'sports' | 'city'>;
  /** Порядковый номер в списке: задаёт оттенок пятна, соседние карточки различаются. */
  index?: number;
  className?: string;
}

/** Рендерит кликабельную карточку организации с единственной ссылкой внутри заголовка для читалок экрана. */
export const OrganizationCard = ({ organization, index = 0, className }: IOrganizationCardProps) => {
  const visibleSports = organization.sports.slice(0, MAX_VISIBLE_SPORTS);
  const hiddenSports = organization.sports.length - visibleSports.length;

  return (
    <article className={cn('sl-sport-card', className)} data-tone={index % TONES}>
      <div className="flex items-start justify-between gap-3">
        <p className="sl-activity__sport min-w-0 text-sm wrap-break-word">{organization.city || 'Город не указан'}</p>
        <span className="sl-sport-card__arrow" aria-hidden="true">
          <ArrowRight width={20} height={20} />
        </span>
      </div>
      <h2 className="text-xl leading-tight font-semibold wrap-break-word text-foreground">
        <TransitionLink
          href={getOrganizationRoute(organization.id)}
          className="outline-none after:absolute after:inset-0 after:z-10"
        >
          {organization.name}
        </TransitionLink>
      </h2>
      <p className="line-clamp-2 text-sm wrap-break-word text-muted">{organization.description}</p>
      {visibleSports.length > 0 && (
        <ul aria-label="Виды спорта" className="mt-auto flex flex-wrap gap-1.5">
          {visibleSports.map((sport) => (
            <li key={sport.id} className="rounded-full bg-zinc-100 px-3 py-1 text-sm text-zinc-700">
              {sport.name}
            </li>
          ))}
          {hiddenSports > 0 && (
            <li className="rounded-full bg-zinc-100 px-3 py-1 text-sm text-zinc-700">+{hiddenSports}</li>
          )}
        </ul>
      )}
    </article>
  );
};
