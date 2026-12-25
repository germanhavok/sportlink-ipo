import { Page } from "../common/pagination";
import { SkillLevel } from "../profiles/profile-enums";
import { EventParticipation } from "./event-participation.entity";
import { ParticipationStatus } from "./participation-status.enum";

export type ParticipationValues = Pick<
  EventParticipation,
  | "status"
  | "teamId"
  | "roleSlotId"
  | "message"
  | "answer"
  | "decisionReason"
  | "decidedByUserId"
  | "decidedAt"
  | "inviteId"
  | "firstTime"
  | "meetRequest"
>;
export type NewParticipation = ParticipationValues &
  Pick<EventParticipation, "eventId" | "userId">;

export interface ParticipationFilter {
  eventId?: number;
  userId?: number;
  status?: ParticipationStatus;
  scope?: "upcoming" | "past";
  now?: Date;
  page: number;
  limit: number;
}

/**
 * Хранит участия без загруженных связей. Изменения и подсчёт мест вызываются
 * в одной транзакции под блокировкой строки мероприятия.
 */
export interface PublicParticipant {
  id: number;
  name: string;
  teamId: number | null;
  roleSlotId: number | null;
}

export interface ParticipantProfile {
  id: number;
  name: string;
  level: SkillLevel | null;
  roleCodes: string[];
}

export interface ParticipationsRepository {
  /** Загружает имена и интересы к официальному виду спорта одним батчем. */
  participantProfiles(
    userIds: number[],
    sportId: number,
  ): Promise<ParticipantProfile[]>;
  listConfirmed(eventId: number): Promise<PublicParticipant[]>;
  listWaitlisted(eventId: number): Promise<EventParticipation[]>;
  findById(id: number): Promise<EventParticipation | null>;
  findByEventAndUser(
    eventId: number,
    userId: number,
  ): Promise<EventParticipation | null>;
  list(filter: ParticipationFilter): Promise<Page<EventParticipation>>;
  countConfirmed(eventId: number): Promise<number>;
  create(data: NewParticipation): Promise<EventParticipation>;
  update(
    id: number,
    changes: Partial<ParticipationValues> & { createdAt?: Date },
  ): Promise<EventParticipation>;
}

export const PARTICIPATIONS_REPOSITORY = Symbol("PARTICIPATIONS_REPOSITORY");
