import type { IAuthServiceSchemas } from '../../authServiceSchemas';

/** Берём из поля DTO, а не из именованной схемы `UserRole`: так тип не зависит от того, вынесет ли генератор enum в компонент. */
export type IUserRole = IAuthServiceSchemas['MeDto']['role'];

export type ITokenPair = IAuthServiceSchemas['TokenPairDto'];

export type ILoginRequest = IAuthServiceSchemas['LoginDto'];

export type IUpdateMeRequest = IAuthServiceSchemas['UpdateMeDto'];

export type IRegisterUserRequest = IAuthServiceSchemas['RegisterUserDto'];

export type IRegisterOrganizationRequest = IAuthServiceSchemas['RegisterOrganizationDto'];

/** Текущий аккаунт; `organization` равен `null` для ролей user и admin. */
export type IMe = IAuthServiceSchemas['MeDto'];
