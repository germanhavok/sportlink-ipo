import { toOrganizationProfileInput } from '@/features/organization-profile-form/model/mappers';
import type { IRegisterOrganizationRequest, IRegisterUserRequest } from '@/shared/api/auth/model/types';
import type { IOrganizationRegistrationFormValues, IUserRegistrationFormValues } from './schema';

/** Форма регистрации участника → `RegisterUserDto` (пароль отправляется как есть, без trim). */
export const toRegisterUserRequest = (values: IUserRegistrationFormValues): IRegisterUserRequest => ({
  login: values.login.trim(),
  name: values.name.trim(),
  password: values.password,
});

/** Форма регистрации организации → `RegisterOrganizationDto`. */
export const toRegisterOrganizationRequest = (
  values: IOrganizationRegistrationFormValues,
): IRegisterOrganizationRequest => ({
  login: values.login.trim(),
  password: values.password,
  name: values.representativeName.trim(),
  organization: toOrganizationProfileInput(values),
});
