import type { IAuthServicePaths, IAuthServiceSchemas } from '../../authServiceSchemas';

/** Подходящий человек для недостающего места: имя, уровень, роли и причины, без логина. */
export type ICandidate = IAuthServiceSchemas['CandidateDto'];
export type ICreateInvitation = IAuthServiceSchemas['CreateInvitationDto'];
export type IInvite = IAuthServiceSchemas['InviteDto'];

export type IGetEventCandidatesQuery = NonNullable<
  IAuthServicePaths['/api/v1/events/{id}/candidates']['get']['parameters']['query']
>;
