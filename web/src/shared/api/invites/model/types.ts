import type { components } from '../../schema/auth-service';

/** Ссылка-приглашение в виде, который видит автор мероприятия. */
export type IInvite = components['schemas']['InviteDto'];

export type IInviteState = components['schemas']['InviteState'];

export type ICreateInviteBody = components['schemas']['CreateInviteDto'];

/** Публичное превью ссылки: мероприятие, команда/роль и причина недействительности. */
export type IInvitePreview = components['schemas']['InvitePreviewDto'];

export type IAcceptInviteBody = components['schemas']['AcceptInviteDto'];

export type IInviteParticipation = components['schemas']['ParticipationDto'];
