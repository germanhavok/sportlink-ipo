import { EventBan } from "../participations/event-ban.entity";
import { EventParticipation } from "../participations/event-participation.entity";
import { ParticipationStatus } from "../participations/participation-status.enum";
import {
  ConfirmedSeat,
  RecommendationsRepository,
  ViewerParticipation,
} from "./recommendations.repository";

export interface RecommendationsStore {
  participations: EventParticipation[];
  eventBans: EventBan[];
}

/** Повторяет пакетное чтение участий и блокировок из общего тестового состояния. */
export class InMemoryRecommendationsRepository implements RecommendationsRepository {
  constructor(private readonly state: () => RecommendationsStore) {}

  async listConfirmedSeats(
    eventIds: readonly number[],
  ): Promise<ConfirmedSeat[]> {
    const ids = new Set(eventIds);
    return this.state()
      .participations.filter(
        (item) =>
          ids.has(item.eventId) &&
          item.status === ParticipationStatus.Confirmed,
      )
      .map(({ eventId, teamId, roleSlotId }) => ({
        eventId,
        teamId,
        roleSlotId,
      }));
  }

  async listViewerParticipations(
    userId: number,
    eventIds: readonly number[],
  ): Promise<ViewerParticipation[]> {
    const ids = new Set(eventIds);
    return this.state()
      .participations.filter(
        (item) => item.userId === userId && ids.has(item.eventId),
      )
      .map(({ eventId, status }) => ({ eventId, status }));
  }

  async listBannedEventIds(
    userId: number,
    eventIds: readonly number[],
  ): Promise<number[]> {
    const ids = new Set(eventIds);
    return this.state()
      .eventBans.filter((ban) => ban.userId === userId && ids.has(ban.eventId))
      .map((ban) => ban.eventId);
  }
}
