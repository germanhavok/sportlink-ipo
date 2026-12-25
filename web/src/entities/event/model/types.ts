import type { components } from '@/shared/api/schema/auth-service';

type ISchemas = components['schemas'];

/** Карточка мероприятия (`GET /events/{id}`): `myParticipation` и `privateInfo` зависят от зрителя. */
export type IEventDto = ISchemas['EventDetailsDto'];
export type IParticipationDto = ISchemas['ParticipationDto'];
export type IActivityFormat = ISchemas['ActivityFormat'];
export type IRegistrationMode = ISchemas['RegistrationMode'];
export type IEventStatus = ISchemas['EventStatus'];
export type IParticipationStatus = ISchemas['ParticipationStatus'];
export type ISkillLevel = ISchemas['SkillLevel'];
export type ILocationType = ISchemas['LocationType'];
export type IJoinState = ISchemas['JoinState'];
export type ITeamDto = ISchemas['EventTeamDto'];
export type IRoleSlotDto = ISchemas['EventRoleSlotDto'];
export type IFeedbackReason = ISchemas['FeedbackReason'];

/** Мероприятие выдачи; `distanceKm` приходит только при поиске `near` и только у офлайна. */
export type IEvent = ISchemas['EventDto'];
export type ICreateEvent = ISchemas['CreateEventDto'];
