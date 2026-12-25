'use client';

import type { IEventDto } from '@/entities/event';
import { getTeamOptions } from '@/entities/event/model/teamOptions';
import { getParticipationView } from '@/features/event-participation/model/getParticipationView';
import { useSportLevelQuestion } from '@/features/sport-level-question';
import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getEventParticipantsQueryOptions } from '@/shared/api/getPublicEvent';
import { getSportQueryOptions } from '@/shared/api/sports/api/getSport';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { getRecruitmentRoles } from '../model/recruitmentRoles';
import { TeamForm } from './TeamForm';

export interface IEventTeamsProps {
  event: IEventDto;
  now?: Date;
}

/** Рендерит составы и объявления команд; занятые места считает по загруженному составу, капитану даёт править свою команду. */
export const EventTeams = ({ event, now }: IEventTeamsProps) => {
  const me = useQuery(getMeQueryOptions());
  const participants = useQuery(getEventParticipantsQueryOptions(event.id));
  const sport = useQuery(
    getSportQueryOptions(event.sport.id, { enabled: event.format === 'team' || event.format === 'player_game' }),
  );
  const level = useSportLevelQuestion(event);
  const titleId = useId();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [checking, setChecking] = useState(false);
  const teams = event.teams.map((team) => ({
    ...team,
    taken: participants.data?.filter((person) => person.teamId === team.id).length ?? team.taken,
  }));
  const options = getTeamOptions({ ...event, teams }, me.data ?? null);
  const view = now ? getParticipationView(event, me.data ?? null, { now }) : null;
  const registrationOpen = view?.primaryAction?.kind === 'join' || view?.primaryAction?.kind === 'apply';
  const editingOpen =
    !!now &&
    event.status === 'published' &&
    now.getTime() < new Date(event.endsAt ?? new Date(event.startsAt).getTime() + 3_600_000).getTime();
  const editedTeam = options.teams.find((team) => team.id === editing);
  const roles = getRecruitmentRoles(event, sport.data?.template?.roles);
  const create = async () => {
    setChecking(true);
    try {
      if (await level.beforeJoin().catch(() => true)) setEditing('new');
    } finally {
      setChecking(false);
    }
  };

  if (event.format !== 'player_game' && event.format !== 'team') return null;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className="text-subtitle font-semibold">
        Команды
      </h2>
      {options.teams.length === 0 && (
        <p className="text-base text-zinc-700">
          Команд пока нет. Соберите первую — другие участники смогут к вам присоединиться.
        </p>
      )}
      <div className="grid min-w-0 gap-3 tablet-md:grid-cols-2">
        {options.teams.map((team) => (
          <article
            key={team.id}
            className={cn(
              'min-w-0 rounded-xl border-2 border-zinc-200 p-4',
              team.isMine && 'border-accent bg-accent/5',
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-lg font-semibold wrap-break-word">{team.name}</h3>
              <span className="text-base tabular-nums">
                {team.capacity === null ? `${team.taken} участников` : `${team.taken} из ${team.capacity}`}
              </span>
            </div>
            {team.isMine && <p className="mt-2 text-base font-semibold">Вы в этой команде</p>}
            {team.isFull && <p className="mt-2 text-base text-zinc-700">Мест нет</p>}
            {team.lookingFor.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-1.5 text-base wrap-break-word">
                Ищем:
                {sport.isPending ? (
                  // Названия ролей приходят из справочника вида спорта: до ответа вместо них был бы технический код
                  <span role="status" aria-label="Загружаем названия ролей" className="inline-flex w-32">
                    <Skeleton loading className="h-6 w-full rounded-lg" containerClassName="w-full" />
                  </span>
                ) : (
                  team.lookingFor.map((code) => roles.find((role) => role.code === code)?.name ?? code).join(', ')
                )}
              </div>
            )}
            {team.captain && <p className="mt-2 text-base text-zinc-600">Капитан: {team.captain.name}</p>}
            <Skeleton loading={participants.isPending} className="mt-3 min-h-6">
              {participants.data && (
                <ul aria-label={`Состав команды «${team.name}»`} className="mt-3 flex flex-col gap-1 text-base">
                  {participants.data
                    .filter((person) => person.teamId === team.id)
                    .map((person) => (
                      <li key={person.id} className="wrap-break-word">
                        {person.name}
                        {person.roleSlotId !== null &&
                        event.roleSlots.find((slot) => slot.id === person.roleSlotId)?.name
                          ? ` · ${event.roleSlots.find((slot) => slot.id === person.roleSlotId)?.name}`
                          : ''}
                      </li>
                    ))}
                </ul>
              )}
            </Skeleton>
            {team.canEdit && editingOpen && (
              <Button
                className={cn(secondaryButtonClassName, 'mt-3')}
                onPress={() => setEditing(team.id)}
                aria-label={`Изменить команду «${team.name}»`}
              >
                Изменить
              </Button>
            )}
          </article>
        ))}
      </div>
      {participants.isError && (
        <div className="flex flex-col items-start gap-2">
          <ErrorAlert title="Не удалось загрузить составы" message={getApiErrorMessage(participants.error)} />
          <Button className={secondaryButtonClassName} onPress={() => void participants.refetch()}>
            Повторить
          </Button>
        </div>
      )}
      {event.format === 'team' && event.status === 'published' && !registrationOpen && (me.isPending || !now) && (
        // Кнопка зависит от аккаунта и момента времени: пока они неизвестны, держим для неё место
        <div role="status" aria-busy="true" aria-label="Загружаем возможность собрать команду" className="w-full">
          <Skeleton loading className="h-13 w-48 rounded-[15px]" containerClassName="w-48 max-w-full" />
        </div>
      )}
      {event.format === 'team' && registrationOpen && (
        <div className="flex flex-col items-start gap-2">
          <Button
            className={secondaryButtonClassName}
            isDisabled={!options.canCreate || checking}
            onPress={() => void create()}
          >
            {checking ? 'Проверяем…' : 'Собрать команду'}
          </Button>
          {options.limitReached && <p className="text-base text-zinc-700">Все команды уже собраны</p>}
        </div>
      )}
      {editing !== null && (editing === 'new' || editedTeam?.canEdit) && (
        <TeamForm
          key={editing}
          eventId={event.id}
          teamId={editedTeam?.id}
          initialValues={{ name: editedTeam?.name ?? '', lookingFor: editedTeam?.lookingFor ?? [] }}
          roles={roles}
          rolesLoading={sport.isPending}
          rolesError={sport.error}
          onRetryRoles={() => void sport.refetch()}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
};
