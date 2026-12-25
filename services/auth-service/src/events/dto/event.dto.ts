import { SpecialGroupDto } from "../../special-groups/special-group.dto";
import { SkillLevel } from "../../profiles/profile-enums";
import { SportRoleDto } from "../../sports/dto/sport-template.dto";
import { ApiProperty } from "@nestjs/swagger";
import { ActivityEvent } from "../activity-event.entity";
import { LocationType, JoinState } from "../events.types";
import {
  ActivityFormat,
  RegistrationMode,
  EventStatus,
} from "../activity-format";

/** Показывает только публичное имя автора без логина и данных сессии. */
export class EventOrganizerDto {
  @ApiProperty({ type: "integer" })
  id!: number;
  @ApiProperty({ type: "string" })
  name!: string;
}

/** Связывает мероприятие с существующим справочником спорта. */
export class EventSportDto {
  @ApiProperty({ type: "boolean" })
  isAdminDefined!: boolean;
  @ApiProperty({ type: "integer" })
  id!: number;
  @ApiProperty({ type: "string" })
  name!: string;
}

/** Показывает организацию, от имени которой опубликована встреча. */
export class EventOrganizationDto {
  @ApiProperty({ type: "integer" })
  id!: number;
  @ApiProperty({ type: "string" })
  name!: string;
  @ApiProperty({ type: "boolean" })
  verified!: boolean;
}

/** Показывает вместимость команды и её публичного капитана. */
export class EventTeamDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "string" }) name!: string;
  @ApiProperty({ type: "integer", nullable: true }) capacity!: number | null;
  @ApiProperty({ type: "integer" }) taken!: number;
  @ApiProperty({ type: EventOrganizerDto, nullable: true })
  captain!: EventOrganizerDto | null;
  @ApiProperty({ type: String, isArray: true }) lookingFor!: string[];
}
/** Показывает квоту роли и количество подтверждённых участников. */
export class EventRoleSlotDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "string" }) code!: string;
  @ApiProperty({ type: "string" }) name!: string;
  @ApiProperty({ type: "integer" }) capacity!: number;
  @ApiProperty({ type: "integer" }) taken!: number;
  @ApiProperty({ type: "integer", nullable: true }) teamId!: number | null;
}

/** Возвращает снимок настроек и квоты без закрытой информации об участниках. */
export class EventDto {
  @ApiProperty({ type: "integer", nullable: true }) specialGroupId!:
    number | null;
  @ApiProperty({ type: SpecialGroupDto, nullable: true })
  specialGroup!: SpecialGroupDto | null;

  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  levelMin!: SkillLevel | null;
  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  levelMax!: SkillLevel | null;
  @ApiProperty({ type: "boolean" }) beginnerFriendly!: boolean;
  @ApiProperty({ type: "boolean" }) waitlistEnabled!: boolean;
  @ApiProperty({ type: String, isArray: true }) equipment!: string[];
  @ApiProperty({ type: SportRoleDto, isArray: true }) roles!: SportRoleDto[];
  @ApiProperty({ type: "string", nullable: true }) applicationQuestion!:
    string | null;
  @ApiProperty({ type: "string", nullable: true }) prizes!: string | null;
  @ApiProperty({ type: "integer", nullable: true }) teamCount!: number | null;
  @ApiProperty({ type: "integer", nullable: true }) teamSize!: number | null;
  @ApiProperty({ type: "integer", nullable: true }) seriesSourceEventId!:
    number | null;
  @ApiProperty({ type: "number", nullable: true, required: false })
  distanceKm?: number | null;
  @ApiProperty({ type: EventTeamDto, isArray: true }) teams!: EventTeamDto[];
  @ApiProperty({ type: EventRoleSlotDto, isArray: true })
  roleSlots!: EventRoleSlotDto[];
  @ApiProperty({ type: EventOrganizationDto, nullable: true })
  organization!: EventOrganizationDto | null;
  @ApiProperty({ enum: LocationType, enumName: "LocationType" })
  locationType!: LocationType;
  @ApiProperty({ type: "number", nullable: true })
  latitude!: number | null;
  @ApiProperty({ type: "number", nullable: true })
  longitude!: number | null;
  @ApiProperty({ type: "string", nullable: true })
  onlinePlatform!: string | null;
  @ApiProperty({ type: "string", nullable: true })
  privateInfo!: string | null;
  @ApiProperty({ type: "boolean" })
  allowLateJoin!: boolean;
  @ApiProperty({ type: "string", nullable: true })
  cancelReason!: string | null;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  cancelledAt!: string | null;
  @ApiProperty({ type: "string", nullable: true })
  moderationReason!: string | null;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  moderatedAt!: string | null;
  @ApiProperty({ type: "integer" })
  participantsCount!: number;
  @ApiProperty({ type: "integer" })
  pendingCount!: number;
  @ApiProperty({ type: "integer", nullable: true })
  spotsLeft!: number | null;
  @ApiProperty({ enum: JoinState, enumName: "JoinState" })
  joinState!: JoinState;
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "integer" })
  sportId!: number;

  @ApiProperty({ type: "string" })
  title!: string;

  @ApiProperty({ type: "string" })
  description!: string;

  @ApiProperty({ type: "string" })
  location!: string;

  @ApiProperty({ type: "string" })
  conditions!: string;

  @ApiProperty({ enum: ActivityFormat, enumName: "ActivityFormat" })
  format!: ActivityFormat;

  @ApiProperty({ enum: RegistrationMode, enumName: "RegistrationMode" })
  registrationMode!: RegistrationMode;

  @ApiProperty({ enum: EventStatus, enumName: "EventStatus" })
  status!: EventStatus;

  @ApiProperty({ type: "string", format: "date-time" })
  startsAt!: string;

  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  endsAt!: string | null;

  @ApiProperty({ type: "integer", nullable: true })
  minParticipants!: number | null;

  @ApiProperty({ type: "integer", nullable: true })
  maxParticipants!: number | null;

  @ApiProperty({ type: "integer", nullable: true })
  minAge!: number | null;

  @ApiProperty({ type: "integer", nullable: true })
  maxAge!: number | null;

  @ApiProperty({ type: "string", nullable: true })
  skillLevel!: string | null;

  @ApiProperty({ type: "string", nullable: true })
  hostName!: string | null;

  @ApiProperty({ type: "integer", minimum: 1 })
  version!: number;

  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;

  @ApiProperty({ type: "string", format: "date-time" })
  updatedAt!: string;

  @ApiProperty({ type: EventOrganizerDto })
  organizer!: EventOrganizerDto;

  @ApiProperty({ type: EventSportDto })
  sport!: EventSportDto;

  /** Формирует публичный ответ из загруженного мероприятия и его связей. */
  static fromEntity(event: ActivityEvent): EventDto {
    return {
      levelMin: event.levelMin,
      levelMax: event.levelMax,
      beginnerFriendly: event.beginnerFriendly,
      equipment: event.equipment,
      roles: event.roles,
      applicationQuestion: event.applicationQuestion,
      prizes: event.prizes,
      teamCount: event.teamCount,
      teamSize: event.teamSize,
      waitlistEnabled: event.waitlistEnabled,
      seriesSourceEventId: event.seriesSourceEventId,
      teams: [],
      roleSlots: [],
      ...(event.distanceKm !== undefined
        ? { distanceKm: event.distanceKm }
        : {}),
      organization: event.organization
        ? {
            id: event.organization.id,
            name: event.organization.name,
            verified: event.organization.status === "approved",
          }
        : null,
      locationType: event.locationType,
      latitude: event.latitude,
      longitude: event.longitude,
      onlinePlatform: event.onlinePlatform,
      privateInfo: null,
      allowLateJoin: event.allowLateJoin,
      cancelReason: event.cancelReason,
      cancelledAt: event.cancelledAt?.toISOString() ?? null,
      moderationReason: event.moderationReason,
      moderatedAt: event.moderatedAt?.toISOString() ?? null,
      participantsCount: 0,
      pendingCount: 0,
      spotsLeft: event.maxParticipants,
      joinState: JoinState.Closed,
      id: event.id,
      specialGroupId: event.specialGroupId ?? null,
      specialGroup: event.specialGroup
        ? {
            id: event.specialGroup.id,
            name: event.specialGroup.name,
            description: event.specialGroup.description,
            sortOrder: event.specialGroup.sortOrder,
            isArchived: event.specialGroup.isArchived,
          }
        : null,
      sportId: event.sportId,
      title: event.title,
      description: event.description,
      location: event.location,
      conditions: event.conditions,
      format: event.format,
      registrationMode: event.registrationMode,
      status: event.status,
      minParticipants: event.minParticipants,
      maxParticipants: event.maxParticipants,
      minAge: event.minAge,
      maxAge: event.maxAge,
      skillLevel: event.skillLevel,
      hostName: event.hostName,
      version: event.version,
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt?.toISOString() ?? null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
      organizer: { id: event.organizer.id, name: event.organizer.name },
      sport: {
        id: event.sport.id,
        name: event.sport.name,
        isAdminDefined: event.sport.isAdminDefined,
      },
    };
  }
}

/** Оборачивает выдачу в принятую в сервисе постраничную структуру. */
export class EventPageDto {
  @ApiProperty({ type: EventDto, isArray: true })
  items!: EventDto[];
  @ApiProperty({ type: "integer" })
  total!: number;
  @ApiProperty({ type: "integer" })
  page!: number;
  @ApiProperty({ type: "integer" })
  limit!: number;
}

/** Описывает формат и необходимые поля для построения формы мероприятия. */
export class ActivityFormatDto {
  @ApiProperty({ enum: ActivityFormat, enumName: "ActivityFormat" })
  format!: ActivityFormat;
  @ApiProperty({ type: "string" })
  label!: string;
  @ApiProperty({
    enum: RegistrationMode,
    enumName: "RegistrationMode",
    isArray: true,
  })
  allowedModes!: RegistrationMode[];
  @ApiProperty({ type: "string", isArray: true })
  requiredFields!: string[];
}
