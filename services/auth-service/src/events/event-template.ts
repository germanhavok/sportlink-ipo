import { isDeepStrictEqual } from "node:util";
import { ApiException } from "../common/api-exception";
import { Sport } from "../sports/sport.entity";
import { SportTemplate } from "../sports/sport-template";
import { normalizeCatalogTemplate } from "../sports/normalize-catalog-template";
import { ActivityEvent } from "./activity-event.entity";
import { ActivityFormat } from "./activity-format";
import { CreateEventDto, UpdateEventDto } from "./dto/event-input.dto";
import { EventTemplateSnapshot } from "./events.types";

const labels: Record<string, string> = {
  format: "Формат",
  registrationMode: "Режим записи",
  locationType: "Тип места",
  minAge: "Минимальный возраст",
  maxAge: "Максимальный возраст",
  levelMin: "Минимальный уровень",
  levelMax: "Максимальный уровень",
  allowLateJoin: "Можно после начала",
  teamCount: "Количество команд",
  teamSize: "Размер команды",
  roles: "Роли",
};

/** Копирует совместимый шаблон при создании/смене спорта; PATCH сохраняет исходный снимок и закрепления. */
export function applyEventTemplate(
  dto: CreateEventDto | UpdateEventDto,
  sport: Sport,
  current?: ActivityEvent,
): {
  input: CreateEventDto | UpdateEventDto;
  snapshot: EventTemplateSnapshot | null;
} {
  const sameSport = current?.sportId === sport.id;
  const snapshot = sameSport
    ? current.templateSnapshot
    : sport.isAdminDefined
      ? {
          format: sport.defaultFormat,
          template: normalizeCatalogTemplate(sport.defaultFormat, {
            ...new SportTemplate(),
            ...sport.template,
          }),
        }
      : null;
  const template = snapshot?.template;
  const defaults = template
    ? Object.fromEntries(
        Object.entries(template).filter(
          ([key, value]) =>
            value !== null &&
            key !== "lockedFields" &&
            key !== "durationMinutes",
        ),
      )
    : {
        beginnerFriendly: true,
        equipment: [],
        roles: [],
      };
  const input: Record<string, unknown> = {
    ...(!current ? defaults : {}),
    ...(!current
      ? { format: snapshot?.format ?? ActivityFormat.OpenGroup }
      : {}),
    ...Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    ),
  };
  if (
    !current &&
    input.endsAt === undefined &&
    template?.durationMinutes &&
    input.startsAt
  ) {
    const start = new Date(String(input.startsAt));
    if (Number.isFinite(start.getTime()))
      input.endsAt = new Date(
        start.getTime() + template.durationMinutes * 60000,
      ).toISOString();
  }
  for (const field of template?.lockedFields ?? []) {
    const expected = field === "format" ? snapshot!.format : template![field];
    if (dto[field] !== undefined && !isDeepStrictEqual(dto[field], expected))
      throw ApiException.badRequest(
        `Поле «${labels[field]}» задано справочником и не может быть изменено`,
      );
    input[field] = expected;
  }
  return { input: input as CreateEventDto | UpdateEventDto, snapshot };
}
