import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { ActivityEvent } from "../events/activity-event.entity";
import { EventStatus } from "../events/activity-format";
import { TakenSeat } from "../events/event-projection";
import { eventJoinState } from "../events/event-rules";
import { JoinState } from "../events/events.types";
import {
  EVENTS_REPOSITORY,
  EventsRepository,
} from "../events/events.repository";
import {
  CANDIDATES_REPOSITORY,
  CandidatesRepository,
  MAX_CANDIDATE_ROWS,
} from "./candidates.repository";
import { CandidateDto, ListCandidatesQueryDto } from "./dto/candidate.dto";
import { RecommendationReasonCode } from "./dto/recommendation.dto";
import { toRecEvent } from "./rec-event.mapper";
import {
  RECOMMENDATIONS_REPOSITORY,
  RecommendationsRepository,
} from "./recommendations.repository";
import {
  CandidateEvent,
  knownRoleCodes,
  levelsInRange,
  missingRoles,
  rankCandidates,
} from "./scoring/candidates";
import { eventWeekIntervals } from "./scoring/weekly-time";

/**
 * «Не хватает вратаря — подходящие люди» (E3): обратный скоринг для автора
 * мероприятия по 04, раздел «Подбор кандидатов».
 */
@Injectable()
export class CandidatesService {
  constructor(
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(RECOMMENDATIONS_REPOSITORY)
    private readonly reads: RecommendationsRepository,
    @Inject(CANDIDATES_REPOSITORY)
    private readonly candidates: CandidatesRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Подходящие люди с интересом к виду спорта мероприятия. Если записаться
   * уже нельзя (отменено, прошло, мест нет) или вид спорта — свой вариант
   * (интересов к нему не бывает), список пуст.
   *
   * @throws ApiException 404 — мероприятия нет, оно снято или удалено
   * @throws ApiException 403 — запрашивает не автор
   * @throws ApiException 400 — команды или роли нет в мероприятии
   */
  async list(
    eventId: number,
    query: ListCandidatesQueryDto,
    actor: AuthenticatedUser,
  ): Promise<CandidateDto[]> {
    const event = await this.events.findById(eventId);
    if (
      !event ||
      ![EventStatus.Published, EventStatus.Cancelled].includes(event.status)
    )
      throw ApiException.notFound("Мероприятие не найдено");
    if (event.organizerUserId !== actor.id)
      throw ApiException.forbidden("Нет доступа к мероприятию");

    const seats = await this.reads.listConfirmedSeats([event.id]);
    const target = toCandidateEvent(event, seats);
    if (
      query.teamId !== undefined &&
      !target.teams.some((team) => team.id === query.teamId)
    )
      throw ApiException.badRequest("Команда не принадлежит мероприятию");
    if (
      query.roleCode !== undefined &&
      !knownRoleCodes(target).has(query.roleCode)
    )
      throw ApiException.badRequest("Такой роли нет в мероприятии");

    const rec = toRecEvent(event, seats);
    if (
      !event.sport.isAdminDefined ||
      eventJoinState(event, this.clock.now()) === JoinState.Closed ||
      (rec.spotsLeft === 0 && !rec.waitlistEnabled)
    )
      return [];

    const missing = missingRoles(target, query.teamId).filter(
      (role) => query.roleCode === undefined || role.code === query.roleCode,
    );
    const profiles = await this.candidates.listCandidates({
      eventId: event.id,
      sportId: event.sport.id,
      organizerUserId: event.organizerUserId,
      levels: levelsInRange(target),
      roleCodes: missing.map((role) => role.code),
      eventIntervals: eventWeekIntervals(target),
      limit: MAX_CANDIDATE_ROWS,
    });
    return rankCandidates(profiles, target, missing, query.limit).map(
      (item) => ({
        user: { id: item.candidate.userId, name: item.candidate.name },
        level: item.candidate.level,
        roleCodes: [...item.candidate.roleCodes],
        score: item.score,
        reasons: item.reasons.map((reason) => ({
          code: reason.code as RecommendationReasonCode,
          text: reason.text,
        })),
      }),
    );
  }
}

/** Мероприятие со связями и подтверждёнными местами → вход подбора кандидатов. */
export function toCandidateEvent(
  event: ActivityEvent,
  confirmed: readonly TakenSeat[],
): CandidateEvent {
  const rec = toRecEvent(event, confirmed);
  return {
    startsAt: rec.startsAt,
    latitude: rec.latitude,
    longitude: rec.longitude,
    endsAt: rec.endsAt,
    durationMinutes: rec.durationMinutes,
    levelMin: rec.levelMin,
    levelMax: rec.levelMax,
    sportName: rec.sport.name,
    roleNames: rec.roleNames,
    roleSlots: (event.roleSlots ?? []).map((slot) => ({
      code: slot.code,
      name: slot.name,
      teamId: slot.teamId,
      capacity: slot.capacity,
      taken: confirmed.filter((seat) => seat.roleSlotId === slot.id).length,
    })),
    teams: (event.teams ?? []).map((team) => ({
      id: team.id,
      capacity: team.capacity,
      membersCount: confirmed.filter((seat) => seat.teamId === team.id).length,
      lookingFor: team.lookingFor,
    })),
  };
}
