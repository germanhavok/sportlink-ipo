import type { IAuthServicePaths, IAuthServiceSchemas } from '../../authServiceSchemas';

/** Берём из поля DTO, а не из именованной схемы `OrganizationStatus`: так тип не зависит от того, вынесет ли генератор enum в компонент. */
export type IOrganizationStatus = IAuthServiceSchemas['OrganizationDto']['status'];

/** Профиль своей организации (кабинет), со статусом допуска. */
export type IOrganization = IAuthServiceSchemas['OrganizationDto'];

/** Публичный профиль одобренной организации. */
export type IPublicOrganization = IAuthServiceSchemas['PublicOrganizationDto'];

export type IPublicOrganizationList = IAuthServiceSchemas['PublicOrganizationListDto'];

/** Профиль организации при регистрации. */
export type IOrganizationProfileInput = IAuthServiceSchemas['OrganizationProfileInputDto'];

export type IUpdateOrganizationRequest = IAuthServiceSchemas['UpdateOrganizationDto'];

export type IGetPublicOrganizationsParams = NonNullable<
  IAuthServicePaths['/api/v1/organizations']['get']['parameters']['query']
>;
