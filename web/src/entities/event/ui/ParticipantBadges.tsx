import { StatusBadge } from '@/shared/ui/StatusBadge';
import { getParticipantBadges, type IParticipantWelcomeFlags } from '../model/participantBadges';

export interface IParticipantBadgesProps {
  participation: IParticipantWelcomeFlags;
  showOrganizerHint?: boolean;
}

/** Рендерит отметки от лица участника; для организатора описывает участника и добавляет совет. */
export const ParticipantBadges = ({ participation, showOrganizerHint = false }: IParticipantBadgesProps) => {
  const badges = getParticipantBadges(participation, showOrganizerHint ? 'organizer' : 'participant');
  if (badges.length === 0) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap gap-2" aria-label="Отметки участника">
        {badges.map((badge) => (
          <StatusBadge key={badge} tone="warning">
            {badge}
          </StatusBadge>
        ))}
      </div>
      {showOrganizerHint && (
        <p className="text-base wrap-break-word text-zinc-600">
          {participation.meetRequest
            ? 'Встретьте участника у места сбора и помогите познакомиться с группой.'
            : 'Представьтесь участнику и расскажите, как проходит встреча.'}
        </p>
      )}
    </div>
  );
};
