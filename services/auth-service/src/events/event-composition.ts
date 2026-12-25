import { ActivityEvent } from "./activity-event.entity";
import { ActivityFormat } from "./activity-format";

/** Определяет, требуется ли пересоздать квоты до появления подтверждённых участников. */
export function compositionChanged(
  a: ActivityEvent,
  b: ActivityEvent,
): boolean {
  return (
    a.format !== b.format ||
    a.teamCount !== b.teamCount ||
    a.teamSize !== b.teamSize ||
    JSON.stringify(a.roles) !== JSON.stringify(b.roles)
  );
}

/** Формирует стороны игры; участники командного формата создают свои команды отдельно. */
export function defaultTeamNames(
  event: Pick<ActivityEvent, "format" | "teamCount">,
): string[] {
  return event.format === ActivityFormat.PlayerGame
    ? Array.from({ length: event.teamCount ?? 0 }, (_, i) => `Команда ${i + 1}`)
    : [];
}
