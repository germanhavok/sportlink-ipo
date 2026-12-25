import { RegistrationMode } from "../events/activity-format";
import { UserRole } from "../users/user-role.enum";
import { ParticipationStatus } from "./participation-status.enum";

export interface ParticipationEvent {
  organizerUserId: number;
  status: string;
  registrationMode: RegistrationMode;
  startsAt: Date;
  endsAt: Date | null;
  durationMinutes?: number | null;
  allowLateJoin: boolean;
  maxParticipants: number | null;
  waitlistEnabled: boolean;
}

export type ParticipationRuleResult =
  | { ok: true; nextStatus: ParticipationStatus }
  | { ok: false; code: 403 | 404 | 409; message: string };

export interface ParticipationActor {
  id: number;
  role: UserRole;
}

export interface ExistingParticipation {
  userId: number;
  status: ParticipationStatus;
}

export interface CapacityContext {
  confirmedCount: number;
  teamCount?: number;
  teamCapacity?: number | null;
  slotCount?: number;
  slotCapacity?: number | null;
}

export interface JoinContext extends CapacityContext {
  event: ParticipationEvent | null;
  now: Date;
  user: ParticipationActor;
  existing: ExistingParticipation | null;
  banned: boolean;
}

export interface DecisionContext {
  event: ParticipationEvent | null;
  user: ParticipationActor;
  existing: ExistingParticipation | null;
}

const ACTIVE: ReadonlySet<ParticipationStatus> = new Set([
  ParticipationStatus.Pending,
  ParticipationStatus.Confirmed,
  ParticipationStatus.Waitlisted,
]);
const REJOINABLE: ReadonlySet<ParticipationStatus> = new Set([
  ParticipationStatus.Cancelled,
  ParticipationStatus.Rejected,
  ParticipationStatus.Removed,
]);

/**
 * Проверяет новую или повторную запись по снимку состояния, без чтения БД.
 * Подсчёты и применение результата выполняются под блокировкой мероприятия.
 * Заявка не занимает место; лимиты проверяются при её принятии.
 */
export function canJoin(context: JoinContext): ParticipationRuleResult {
  const { event, user, banned, existing, now } = context;
  if (user.role !== UserRole.User)
    return failure(403, "Записываться могут только участники");
  const unavailable = eventAvailability(event);
  if (unavailable) return unavailable;
  if (!event) return failure(404, "Мероприятие не найдено");
  if (event.organizerUserId === user.id)
    return failure(403, "Автор не может записаться на своё мероприятие");
  if (banned)
    return failure(403, "Организатор ограничил вашу запись на это мероприятие");
  if (!registrationOpen(event, now)) return failure(409, "Запись закрыта");
  if (existing && ACTIVE.has(existing.status))
    return failure(409, "Вы уже записаны");
  if (event.registrationMode === RegistrationMode.Application)
    return success(ParticipationStatus.Pending);
  if (hasCapacity(event, context))
    return success(ParticipationStatus.Confirmed);
  if (event.waitlistEnabled) return success(ParticipationStatus.Waitlisted);
  return failure(409, "Мест нет");
}

/** Проверяет повторную запись после отмены, отклонения или исключения по тем же правилам, что новую. */
export function canRejoin(context: JoinContext): ParticipationRuleResult {
  if (!context.existing || !REJOINABLE.has(context.existing.status))
    return failure(409, "Повторная запись недоступна");
  return canJoin(context);
}

/** Проверяет принятие ожидающей заявки автором, включая срок записи, бан и все лимиты мест. */
export function canApprove(
  context: DecisionContext & CapacityContext & { now: Date; banned: boolean },
): ParticipationRuleResult {
  const invalid = organizerTransition(context, ParticipationStatus.Pending);
  if (invalid) return invalid;
  const { event } = context;
  if (!event) return failure(404, "Мероприятие не найдено");
  if (context.banned)
    return failure(403, "Организатор ограничил вашу запись на это мероприятие");
  if (!registrationOpen(event, context.now))
    return failure(409, "Запись закрыта");
  if (!hasCapacity(event, context)) return failure(409, "Мест нет");
  return success(ParticipationStatus.Confirmed);
}

/** Проверяет отклонение только ожидающей заявки автором мероприятия. */
export function canReject(context: DecisionContext): ParticipationRuleResult {
  return (
    organizerTransition(context, ParticipationStatus.Pending) ??
    success(ParticipationStatus.Rejected)
  );
}

/** Проверяет исключение активного участника, включая заявку и лист ожидания, автором мероприятия. */
export function canRemove(context: DecisionContext): ParticipationRuleResult {
  return (
    organizerTransition(context, [...ACTIVE]) ??
    success(ParticipationStatus.Removed)
  );
}

/** Проверяет отмену своей активной записи строго до начала, даже при разрешённом позднем входе. */
export function canCancel(
  context: DecisionContext & { now: Date },
): ParticipationRuleResult {
  const { event, existing, user, now } = context;
  if (!event || !existing) return failure(404, "Запись не найдена");
  if (user.role !== UserRole.User || existing.userId !== user.id)
    return failure(403, "Нет доступа к записи");
  if (!ACTIVE.has(existing.status)) return failure(409, "Нет активной записи");
  if (!(now.getTime() < event.startsAt.getTime()))
    return failure(409, "Отмена записи после начала невозможна");
  return success(ParticipationStatus.Cancelled);
}

function organizerTransition(
  context: DecisionContext,
  expected: ParticipationStatus | readonly ParticipationStatus[],
): ParticipationRuleResult | null {
  const { event, existing, user } = context;
  if (!event) return failure(404, "Мероприятие не найдено");
  if (event.organizerUserId !== user.id)
    return failure(403, "Нет доступа к мероприятию");
  const unavailable = eventAvailability(event);
  if (unavailable) return unavailable;
  if (!existing) return failure(404, "Запись не найдена");
  if (
    !(typeof expected === "string"
      ? existing.status === expected
      : expected.includes(existing.status))
  )
    return failure(409, "Недопустимый статус записи");
  return null;
}

function eventAvailability(
  event: ParticipationEvent | null,
): ParticipationRuleResult | null {
  if (event?.status === "cancelled") return failure(409, "Запись закрыта");
  if (!event || event.status !== "published")
    return failure(404, "Мероприятие не найдено");
  return null;
}

function registrationOpen(event: ParticipationEvent, now: Date): boolean {
  const end =
    event.endsAt ??
    new Date(event.startsAt.getTime() + (event.durationMinutes ?? 0) * 60000);
  const deadline = event.allowLateJoin ? end : event.startsAt;
  return Number.isFinite(now.getTime()) && now.getTime() < deadline.getTime();
}

function hasCapacity(
  event: ParticipationEvent,
  context: CapacityContext,
): boolean {
  return (
    (event.maxParticipants === null ||
      context.confirmedCount < event.maxParticipants) &&
    (context.teamCapacity == null ||
      (context.teamCount !== undefined &&
        context.teamCount < context.teamCapacity)) &&
    (context.slotCapacity == null ||
      (context.slotCount !== undefined &&
        context.slotCount < context.slotCapacity))
  );
}

function success(nextStatus: ParticipationStatus): ParticipationRuleResult {
  return { ok: true, nextStatus };
}

function failure(
  code: 403 | 404 | 409,
  message: string,
): ParticipationRuleResult {
  return { ok: false, code, message };
}
