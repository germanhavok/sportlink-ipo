import { organizationProfileShape, refineSportsCount } from '@/features/organization-profile-form/model/schema';
import {
  newLoginValidator,
  newPasswordValidator,
  personNameValidator,
} from '@/shared/ui/form/lib/useZodAuthValidators';
import { zodResolver } from '@hookform/resolvers/zod';
import { infer as InferType, object, RefinementCtx, string } from 'zod';

export const PASSWORDS_MISMATCH_MESSAGE = 'Пароли не совпадают';

const passwordConfirmValidator = string().min(1, { message: 'Повторите пароль' });

/** Повтор пароля должен совпадать с паролем; ошибка — у поля повтора. */
export const refinePasswordConfirm = (
  values: { password: string; passwordConfirm: string },
  ctx: RefinementCtx<{ password: string; passwordConfirm: string }>,
) => {
  if (values.passwordConfirm !== '' && values.password !== values.passwordConfirm) {
    ctx.addIssue({ code: 'custom', path: ['passwordConfirm'], message: PASSWORDS_MISMATCH_MESSAGE });
  }
};

export const userRegistrationFormSchema = object({
  login: newLoginValidator,
  name: personNameValidator,
  password: newPasswordValidator,
  passwordConfirm: passwordConfirmValidator,
}).superRefine(refinePasswordConfirm);

export type IUserRegistrationFormValues = InferType<typeof userRegistrationFormSchema>;

export const userRegistrationFormInitialValues: IUserRegistrationFormValues = {
  login: '',
  name: '',
  password: '',
  passwordConfirm: '',
};

export const organizationRegistrationFormSchema = object({
  login: newLoginValidator,
  password: newPasswordValidator,
  passwordConfirm: passwordConfirmValidator,
  representativeName: personNameValidator,
  ...organizationProfileShape,
}).superRefine((values, ctx) => {
  refinePasswordConfirm(values, ctx);
  refineSportsCount(values, ctx);
});

export type IOrganizationRegistrationFormValues = InferType<typeof organizationRegistrationFormSchema>;

export const organizationRegistrationFormInitialValues: IOrganizationRegistrationFormValues = {
  login: '',
  password: '',
  passwordConfirm: '',
  representativeName: '',
  organizationName: '',
  description: '',
  sportIds: [],
  newSportNames: [],
  city: '',
  contactEmail: '',
  contactPhone: '',
  website: '',
};

const userRegistrationFormResolver = zodResolver(userRegistrationFormSchema);
const organizationRegistrationFormResolver = zodResolver(organizationRegistrationFormSchema);

export const useUserRegistrationFormSchema = () => {
  return { schema: userRegistrationFormSchema, resolvedSchema: userRegistrationFormResolver };
};

export const useOrganizationRegistrationFormSchema = () => {
  return { schema: organizationRegistrationFormSchema, resolvedSchema: organizationRegistrationFormResolver };
};
