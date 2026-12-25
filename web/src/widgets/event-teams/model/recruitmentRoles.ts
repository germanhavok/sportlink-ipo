import type { IEventDto } from '@/entities/event';

type IRecruitmentRole = { code: string; name: string };

/** Объединяет роли справочника и мероприятия для набора в команду и подписей в карточке. Сохраняет неизвестные коды из объявлений команд. */
export const getRecruitmentRoles = (
  event: Pick<IEventDto, 'roles' | 'roleSlots' | 'teams'>,
  sportRoles: readonly IRecruitmentRole[] = [],
): IRecruitmentRole[] =>
  Array.from(
    new Map(
      [
        ...event.teams.flatMap((team) => team.lookingFor.map((code) => ({ code, name: code }))),
        ...sportRoles,
        ...(event.roles ?? []),
        ...event.roleSlots,
      ].map(({ code, name }) => [code, { code, name }]),
    ).values(),
  );
