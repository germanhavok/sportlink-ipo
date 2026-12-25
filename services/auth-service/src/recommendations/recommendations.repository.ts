import { ParticipationStatus } from "../participations/participation-status.enum";

/** Подтверждённое место участника: для свободных мест, команд и слотов ролей. */
export interface ConfirmedSeat {
  eventId: number;
  teamId: number | null;
  roleSlotId: number | null;
}

export interface ViewerParticipation {
  eventId: number;
  status: ParticipationStatus;
}

/**
 * Чтение для подборки пачкой по списку мероприятий — по одному запросу на
 * вид данных, без N+1.
 */
export interface RecommendationsRepository {
  /** Подтверждённые участия на этих мероприятиях. */
  listConfirmedSeats(eventIds: readonly number[]): Promise<ConfirmedSeat[]>;
  /** Участия пользователя на этих мероприятиях в любом статусе. */
  listViewerParticipations(
    userId: number,
    eventIds: readonly number[],
  ): Promise<ViewerParticipation[]>;
  /** Мероприятия из списка, где пользователь заблокирован организатором. */
  listBannedEventIds(
    userId: number,
    eventIds: readonly number[],
  ): Promise<number[]>;
}

export const RECOMMENDATIONS_REPOSITORY = Symbol("RECOMMENDATIONS_REPOSITORY");
