import { ActivityEvent } from "../events/activity-event.entity";
import { EventBan } from "../participations/event-ban.entity";
import { EventParticipation } from "../participations/event-participation.entity";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { UserProfile } from "../profiles/user-profile.entity";
import { UserSportInterest } from "../profiles/user-sport-interest.entity";
import { User } from "../users/user.entity";
import { UserRole } from "../users/user-role.enum";
import { CandidateQuery, CandidatesRepository } from "./candidates.repository";
import { EventFeedback } from "./event-feedback.entity";
import { FeedbackType } from "./feedback.enums";
import { CANDIDATE_WEIGHTS, CandidateProfile } from "./scoring/candidates";
import { overlapsWeeklyRanges } from "./scoring/weekly-time";

export interface CandidatesStore {
  users: User[];
  userProfiles: UserProfile[];
  userSportInterests: UserSportInterest[];
  participations: EventParticipation[];
  eventBans: EventBan[];
  eventFeedback: EventFeedback[];
  events: Pick<ActivityEvent, "id" | "organizerUserId">[];
}

/** Повторяет отбор, исключения и порядок SQL-версии на общем тестовом состоянии. */
export class InMemoryCandidatesRepository implements CandidatesRepository {
  constructor(private readonly state: () => CandidatesStore) {}

  async listCandidates(query: CandidateQuery): Promise<CandidateProfile[]> {
    const state = this.state();
    const organizerEvents = new Set(
      state.events
        .filter(
          (event) =>
            event.organizerUserId === query.organizerUserId &&
            event.id !== query.eventId,
        )
        .map((event) => event.id),
    );
    const excluded = new Set([
      ...state.participations
        .filter((item) => item.eventId === query.eventId)
        .map((item) => item.userId),
      ...state.eventBans
        .filter((ban) => ban.eventId === query.eventId)
        .map((ban) => ban.userId),
      ...state.eventFeedback
        .filter(
          (item) =>
            item.eventId === query.eventId &&
            item.type === FeedbackType.NotInterested,
        )
        .map((item) => item.userId),
    ]);
    const rows = state.userSportInterests.flatMap((interest) => {
      const user = state.users.find((item) => item.id === interest.userId);
      if (
        !user ||
        interest.sportId !== query.sportId ||
        user.role !== UserRole.User ||
        user.id === query.organizerUserId ||
        excluded.has(user.id)
      )
        return [];
      const ranges =
        state.userProfiles.find((item) => item.userId === user.id)
          ?.preferredTimeRanges ?? [];
      const candidate: CandidateProfile = {
        userId: user.id,
        name: user.name,
        level: interest.level,
        roleCodes: [...interest.roleCodes],
        preferredTimeRanges: structuredClone(ranges),
        attendedOrganizer: state.participations.some(
          (item) =>
            item.userId === user.id &&
            item.status === ParticipationStatus.Confirmed &&
            organizerEvents.has(item.eventId),
        ),
      };
      const prescore =
        (interest.level !== null && query.levels.includes(interest.level)
          ? CANDIDATE_WEIGHTS.level
          : 0) +
        (interest.roleCodes.some((code) => query.roleCodes.includes(code))
          ? CANDIDATE_WEIGHTS.role
          : 0) +
        (overlapsWeeklyRanges(query.eventIntervals, ranges)
          ? CANDIDATE_WEIGHTS.time
          : 0) +
        (candidate.attendedOrganizer ? CANDIDATE_WEIGHTS.organizer : 0);
      return [{ candidate, prescore }];
    });
    return rows
      .sort(
        (a, b) =>
          b.prescore - a.prescore || a.candidate.userId - b.candidate.userId,
      )
      .slice(0, query.limit)
      .map((row) => row.candidate);
  }
}
