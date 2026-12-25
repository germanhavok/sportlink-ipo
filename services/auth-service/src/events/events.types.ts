import { SkillLevel } from "../profiles/profile-enums";
import { SportTemplate, SportRole } from "../sports/sport-template";
import {
  ActivityFormat,
  RegistrationMode,
  EventStatus,
} from "./activity-format";

export interface EventTemplateSnapshot {
  format: ActivityFormat;
  template: SportTemplate;
}

export enum EventSort {
  StartsAt = "startsAt",
  Distance = "distance",
}

export enum EventDateOrder {
  Asc = "asc",
  Desc = "desc",
}

export enum LocationType {
  Offline = "offline",
  Online = "online",
}
export enum EventScope {
  Upcoming = "upcoming",
  Past = "past",
}
export enum JoinState {
  Open = "open",
  Closed = "closed",
  StartedLateJoinOpen = "started_late_join_open",
}

/** Содержит проверенные значения мероприятия без прав доступа и ORM-связей. */
export interface EventValues {
  specialGroupId: number | null;
  sportId: number;
  title: string;
  description: string;
  location: string;
  locationType: LocationType;
  latitude: number | null;
  longitude: number | null;
  onlinePlatform: string | null;
  privateInfo: string | null;
  allowLateJoin: boolean;
  conditions: string;
  format: ActivityFormat;
  registrationMode: RegistrationMode;
  startsAt: Date;
  endsAt: Date | null;
  minParticipants: number | null;
  maxParticipants: number | null;
  levelMin: SkillLevel | null;
  levelMax: SkillLevel | null;
  beginnerFriendly: boolean;
  equipment: string[];
  roles: SportRole[];
  applicationQuestion: string | null;
  prizes: string | null;
  teamCount: number | null;
  teamSize: number | null;
  waitlistEnabled: boolean;
  seriesSourceEventId: number | null;
  templateSnapshot: EventTemplateSnapshot | null;
  skillLevel: string | null;
  hostName: string | null;
  minAge: number | null;
  maxAge: number | null;
}

/** Ограничивает выборку статусом/владельцем, временем и структурированными фильтрами. */
export interface EventFilter {
  specialGroupId?: number;
  level?: SkillLevel;
  beginnerFriendly?: boolean;
  hasSpots?: boolean;
  near?: { latitude: number; longitude: number };
  radiusKm?: number;
  sort?: EventSort;
  dateOrder?: EventDateOrder;
  status?: EventStatus;
  search?: string;
  sportId?: number;
  format?: ActivityFormat;
  registrationMode?: RegistrationMode;
  locationType?: LocationType;
  organizationId?: number;
  organizerUserId?: number;
  scope?: EventScope;
  now?: Date;
  from?: Date;
  to?: Date;
  moderatedFrom?: Date;
  moderatedTo?: Date;
  id?: number;
  page: number;
  limit: number;
}
