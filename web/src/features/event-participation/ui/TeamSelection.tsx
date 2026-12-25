'use client';

import {
  getRoleOptions,
  getTeamOptions,
  type ITeamSelection,
  type ITeamsEvent,
} from '@/entities/event/model/teamOptions';
import { cn } from '@/shared/lib/cn';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Button } from '@heroui/react';

export interface ITeamSelectionProps {
  event: ITeamsEvent;
  value: ITeamSelection;
  onChange: (value: ITeamSelection) => void;
  isDisabled: boolean;
}

/** Рендерит выбор команды и роли; занятые места доступны для записи в лист ожидания. */
export const TeamSelection = ({ event, value, onChange, isDisabled }: ITeamSelectionProps) => {
  const { teams, canChooseAny, canWaitlist } = getTeamOptions(event, null);
  const roles = getRoleOptions(event, value.teamId);
  const roleRequired =
    !canWaitlist && teams.some((team) => team.id === value.teamId && !team.isFull && !team.canJoinWithoutRole);
  const hasTeams = event.format === 'team' || (event.format === 'player_game' && teams.length > 0);
  const choiceClass = (selected: boolean) =>
    cn(
      secondaryButtonClassName,
      'min-h-11 h-auto whitespace-normal',
      selected && 'border-accent bg-accent/10 text-foreground',
    );

  return (
    <div className="flex flex-col gap-4">
      {hasTeams && (
        <fieldset disabled={isDisabled} className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-semibold">Выберите команду</legend>
          <div className="flex flex-wrap gap-2">
            <Button
              aria-pressed={value.teamId === undefined}
              isDisabled={isDisabled || (!canChooseAny && !(canWaitlist && teams.length > 0))}
              className={choiceClass(value.teamId === undefined)}
              onPress={() => onChange({})}
            >
              Любая
            </Button>
            {teams.map((team) => (
              <Button
                key={team.id}
                aria-pressed={value.teamId === team.id}
                isDisabled={isDisabled || (team.isFull && !canWaitlist)}
                className={choiceClass(value.teamId === team.id)}
                onPress={() => onChange({ teamId: team.id })}
              >
                {team.name} ·{' '}
                {team.isFull
                  ? canWaitlist
                    ? 'Лист ожидания'
                    : 'Мест нет'
                  : team.capacity === null
                    ? `${team.taken} участников`
                    : `${team.taken} из ${team.capacity}`}
              </Button>
            ))}
          </div>
          <p className="text-base text-zinc-600">
            «Любая» — подберём команду со свободными местами.{canWaitlist && ' Если мест нет, добавим в лист ожидания.'}
          </p>
          {value.teamId === undefined && event.roleSlots.some((slot) => slot.teamId !== null) && (
            <p className="text-base text-zinc-600">Для выбора роли сначала выберите команду.</p>
          )}
        </fieldset>
      )}
      {roles.length > 0 && (
        <fieldset disabled={isDisabled} className="flex flex-col gap-2">
          <legend className="mb-2 text-base font-semibold">Кем будете играть?</legend>
          {roleRequired && (
            <p className="mb-2 text-base text-zinc-700">Остались только места под роли. Выберите одну из свободных.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              aria-pressed={value.roleSlotId === undefined}
              isDisabled={isDisabled || roleRequired}
              className={choiceClass(value.roleSlotId === undefined)}
              onPress={() => onChange({ teamId: value.teamId })}
            >
              Без предпочтения
            </Button>
            {roles.map((role) => (
              <Button
                key={role.id}
                aria-pressed={value.roleSlotId === role.id}
                isDisabled={isDisabled || (role.isFull && !canWaitlist)}
                className={choiceClass(value.roleSlotId === role.id)}
                onPress={() => onChange({ ...value, roleSlotId: role.id })}
              >
                {role.name}
                {role.isFull
                  ? canWaitlist
                    ? ' · Лист ожидания'
                    : ' · Мест нет'
                  : ` · ${role.capacity - role.taken} свободно`}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
};
