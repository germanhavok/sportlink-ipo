import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { ActivityEvent } from "../events/activity-event.entity";
import { EventStatus } from "../events/activity-format";
import { eventEndsAt } from "../events/event-rules";
import { projectEvent, TakenSeat } from "../events/event-projection";
import {
  EVENTS_REPOSITORY,
  EventsRepository,
} from "../events/events.repository";
import { ParticipationStatus } from "../participations/participation-status.enum";
import {
  PARTICIPATIONS_REPOSITORY,
  ParticipationsRepository,
} from "../participations/participations.repository";
import {
  PROFILES_REPOSITORY,
  ProfilesRepository,
} from "../profiles/profiles.repository";
import { UserRole } from "../users/user-role.enum";
import { CreateFeedbackDto, EventFeedbackDto } from "./dto/feedback.dto";
import {
  ListRecommendationsQueryDto,
  RecommendationDto,
  RecommendationReasonCode,
  RecommendationRadiusMode,
  RecommendationEligibilityWarning,
} from "./dto/recommendation.dto";
import { FeedbackType } from "./feedback.enums";
import { FEEDBACK_REPOSITORY, FeedbackRepository } from "./feedback.repository";
import { toRecEvent } from "./rec-event.mapper";
import {
  RECOMMENDATIONS_REPOSITORY,
  RecommendationsRepository,
} from "./recommendations.repository";
import { coldStartRank, rankEvents } from "./scoring";
import {
  DEFAULT_RADIUS_KM,
  FEEDBACK_WINDOW_DAYS,
} from "./scoring/scoring.constants";
import {
  GeoPoint,
  RankedEvent,
  RecEvent,
  RecUser,
  RecommendationEligibility,
} from "./scoring/scoring.types";
import { eventDistanceKm } from "./scoring/score-event";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Кандидаты — мероприятия ближайших 30 дней и идущие с поздним входом. */
export const CANDIDATE_HORIZON_DAYS = 30;
/** Ограничение выборки кандидатов по времени начала. */
export const MAX_CANDIDATES = 500;

const RATING_TYPES: ReadonlySet<FeedbackType> = new Set([
  FeedbackType.Liked,
  FeedbackType.Disliked,
]);

interface Candidate extends RecEvent {
  entity: ActivityEvent;
  seats: TakenSeat[];
}

/**
 * «Подобрано для вас» (E2.2): собирает кандидатов и данные участника
 * пачкой и передаёт их чистому подсчёту из `scoring` (04-recommendations).
 */
@Injectable()
export class RecommendationsService {
  constructor(
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
    @Inject(PROFILES_REPOSITORY) private readonly profiles: ProfilesRepository,
    @Inject(PARTICIPATIONS_REPOSITORY)
    private readonly participations: ParticipationsRepository,
    @Inject(RECOMMENDATIONS_REPOSITORY)
    private readonly reads: RecommendationsRepository,
    @Inject(FEEDBACK_REPOSITORY) private readonly feedback: FeedbackRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Гость, не-участник или участник без интересов — холодный старт; иначе
   * персональная подборка с учётом профиля, записей, блокировок и отказов.
   *
   * Без координат не проверяет расстояние. Возраст проверяет только
   * при передаче; режим радиуса одинаков для персонального и холодного подбора.
   *
   * @throws ApiException 400, если передана одна координата или strict без точки
   */
  async list(
    query: ListRecommendationsQueryDto,
    actor?: AuthenticatedUser,
  ): Promise<RecommendationDto[]> {
    if ((query.lat === undefined) !== (query.lng === undefined))
      throw ApiException.badRequest("Укажите обе координаты: lat и lng");
    const point: GeoPoint | null =
      query.lat !== undefined && query.lng !== undefined
        ? { lat: query.lat, lng: query.lng }
        : null;
    if (query.radiusMode === RecommendationRadiusMode.Strict && point === null)
      throw ApiException.badRequest("Для строгого радиуса укажите lat и lng");
    const eligibility: RecommendationEligibility = {
      age: query.age,
      radiusMode: query.radiusMode,
    };
    const now = this.clock.now();
    const candidates = await this.loadCandidates(now);

    const viewer =
      actor?.role === UserRole.User
        ? await this.loadViewer(actor.id, candidates, now)
        : null;
    const ranked =
      viewer && viewer.interests.length > 0
        ? rankEvents(viewer, candidates, point, now, query.limit, eligibility)
        : coldStartRank(
            candidates,
            point,
            viewer?.radiusKm ?? DEFAULT_RADIUS_KM,
            now,
            query.limit,
            viewer ?? undefined,
            eligibility,
          );
    return ranked.map((item) =>
      this.toDto(
        item,
        now,
        point,
        eligibility,
        viewer?.radiusKm ?? DEFAULT_RADIUS_KM,
      ),
    );
  }

  /**
   * Сохраняет «Не подходит» или оценку. Повтор того же типа заменяет
   * причину и время; «Понравилось» и «Не понравилось» взаимоисключающие.
   *
   * @throws ApiException 400 — нет причины у «Не подходит» или причина у оценки
   * @throws ApiException 404 — мероприятие не найдено или снято модератором
   * @throws ApiException 409 — оценка до окончания или без подтверждённого участия
   */
  async createFeedback(
    eventId: number,
    actor: AuthenticatedUser,
    dto: CreateFeedbackDto,
  ): Promise<EventFeedbackDto> {
    const isRating = RATING_TYPES.has(dto.type);
    if (!isRating && dto.reason === undefined)
      throw ApiException.badRequest("Укажите, почему не подходит");
    if (isRating && dto.reason !== undefined)
      throw ApiException.badRequest(
        "Причина указывается только для «Не подходит»",
      );
    const event = await this.events.findById(eventId);
    if (
      !event ||
      ![EventStatus.Published, EventStatus.Cancelled].includes(event.status)
    )
      throw ApiException.notFound("Мероприятие не найдено");
    const now = this.clock.now();
    if (isRating) {
      if (event.status !== EventStatus.Published || eventEndsAt(event) > now)
        throw ApiException.conflict(
          "Оценить можно только прошедшее мероприятие",
        );
      const participation = await this.participations.findByEventAndUser(
        eventId,
        actor.id,
      );
      if (participation?.status !== ParticipationStatus.Confirmed)
        throw ApiException.conflict(
          "Оценить можно только мероприятие, на котором вы были",
        );
    }
    const saved = await this.feedback.save(
      {
        userId: actor.id,
        eventId,
        type: dto.type,
        reason: dto.reason ?? null,
        createdAt: now,
      },
      isRating ? [...RATING_TYPES].filter((type) => type !== dto.type) : [],
    );
    return EventFeedbackDto.fromEntity(saved);
  }

  private async loadCandidates(now: Date): Promise<Candidate[]> {
    const page = await this.events.list({
      now,
      to: new Date(now.getTime() + CANDIDATE_HORIZON_DAYS * DAY_MS),
      page: 1,
      limit: MAX_CANDIDATES,
    });
    const seats = await this.reads.listConfirmedSeats(
      page.items.map((event) => event.id),
    );
    const byEvent = new Map<number, TakenSeat[]>();
    for (const seat of seats) {
      const list = byEvent.get(seat.eventId) ?? [];
      list.push(seat);
      byEvent.set(seat.eventId, list);
    }
    return page.items.map((entity) => {
      const taken = byEvent.get(entity.id) ?? [];
      return { ...toRecEvent(entity, taken), entity, seats: taken };
    });
  }

  private async loadViewer(
    userId: number,
    candidates: readonly Candidate[],
    now: Date,
  ): Promise<RecUser> {
    const eventIds = candidates.map((event) => event.id);
    const [profile, interests, participations, bannedEventIds, feedback] =
      await Promise.all([
        this.profiles.findProfile(userId),
        this.profiles.listInterests(userId),
        this.reads.listViewerParticipations(userId, eventIds),
        this.reads.listBannedEventIds(userId, eventIds),
        this.feedback.listForScoring(
          userId,
          new Date(now.getTime() - FEEDBACK_WINDOW_DAYS * DAY_MS),
        ),
      ]);
    return {
      userId,
      interests: interests.map((item) => ({
        sportId: item.sport.id,
        level: item.level,
        roleCodes: item.roleCodes,
      })),
      preferredTimeRanges: profile?.preferredTimeRanges ?? [],
      preferredSpecialGroupIds: profile?.preferredSpecialGroupIds ?? [],
      radiusKm: profile?.searchRadiusKm ?? DEFAULT_RADIUS_KM,
      feedback,
      participations,
      bannedEventIds,
    };
  }

  private toDto(
    item: RankedEvent<Candidate>,
    now: Date,
    point: GeoPoint | null,
    eligibility: RecommendationEligibility,
    radiusKm: number,
  ): RecommendationDto {
    const distanceKm = eventDistanceKm(item.event, point);
    const warnings: RecommendationEligibilityWarning[] = [];
    if (
      eligibility.age === undefined &&
      (item.event.minAge != null || item.event.maxAge != null)
    )
      warnings.push(RecommendationEligibilityWarning.AgeUnchecked);
    if (item.event.locationType === "offline" && distanceKm === null)
      warnings.push(RecommendationEligibilityWarning.DistanceUnchecked);
    if (
      eligibility.radiusMode === RecommendationRadiusMode.Preferred &&
      distanceKm !== null &&
      distanceKm > radiusKm
    )
      warnings.push(RecommendationEligibilityWarning.OutsidePreferredRadius);
    return {
      event: {
        ...projectEvent(item.event.entity, item.event.seats, now),
        distanceKm,
      },
      score: item.score,
      reasons: item.reasons.map((reason) => ({
        code: reason.code as RecommendationReasonCode,
        text: reason.text,
      })),
      ...(warnings.length > 0 ? { eligibilityWarnings: warnings } : {}),
    };
  }
}
