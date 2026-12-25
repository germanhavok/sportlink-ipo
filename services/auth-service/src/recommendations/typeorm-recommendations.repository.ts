import { EntityManager, In } from "typeorm";
import { EventBan } from "../participations/event-ban.entity";
import { EventParticipation } from "../participations/event-participation.entity";
import { ParticipationStatus } from "../participations/participation-status.enum";
import {
  ConfirmedSeat,
  RecommendationsRepository,
  ViewerParticipation,
} from "./recommendations.repository";

/** Читает участия и блокировки пачкой по `event_id = ANY(...)`. */
export class TypeOrmRecommendationsRepository implements RecommendationsRepository {
  constructor(private readonly manager: EntityManager) {}

  async listConfirmedSeats(
    eventIds: readonly number[],
  ): Promise<ConfirmedSeat[]> {
    if (eventIds.length === 0) return [];
    return this.manager.getRepository(EventParticipation).find({
      select: { eventId: true, teamId: true, roleSlotId: true },
      where: {
        eventId: In([...eventIds]),
        status: ParticipationStatus.Confirmed,
      },
    });
  }

  async listViewerParticipations(
    userId: number,
    eventIds: readonly number[],
  ): Promise<ViewerParticipation[]> {
    if (eventIds.length === 0) return [];
    return this.manager.getRepository(EventParticipation).find({
      select: { eventId: true, status: true },
      where: { userId, eventId: In([...eventIds]) },
    });
  }

  async listBannedEventIds(
    userId: number,
    eventIds: readonly number[],
  ): Promise<number[]> {
    if (eventIds.length === 0) return [];
    const bans = await this.manager.getRepository(EventBan).find({
      select: { eventId: true },
      where: { userId, eventId: In([...eventIds]) },
    });
    return bans.map((ban) => ban.eventId);
  }
}
