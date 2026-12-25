import { normalizeWebsiteUrl } from '@/shared/lib/url';
import { zodResolver } from '@hookform/resolvers/zod';
import { array, email, infer as InferType, number, object, RefinementCtx, string } from 'zod';
import { ORGANIZATION_LIMITS as L } from './limits';

const PHONE_ALLOWED_CHARS = /^[\d\s()+-]+$/;
const PHONE_MIN_DIGITS = 5;

const isEmptyOr = (predicate: (value: string) => boolean) => (value: string) => value === '' || predicate(value);

export const isValidContactPhone = (value: string): boolean =>
  PHONE_ALLOWED_CHARS.test(value) && value.replace(/\D/g, '').length >= PHONE_MIN_DIGITS;

const emailFormat = email();

/** Название своего вида спорта (`newSportNames[]`): 2..60 символов. */
export const sportNameValidator = string()
  .trim()
  .min(L.sportNameMin, { message: `Название вида спорта — не короче ${L.sportNameMin} символов` })
  .max(L.sportNameMax, { message: `Название вида спорта — не длиннее ${L.sportNameMax} символов` });

/** Поля профиля организации — общие для регистрации и редактирования в кабинете. */
export const organizationProfileShape = {
  organizationName: string()
    .trim()
    .min(1, { message: 'Укажите название организации' })
    .min(L.nameMin, { message: `Название — не короче ${L.nameMin} символов` })
    .max(L.nameMax, { message: `Название — не длиннее ${L.nameMax} символов` }),
  description: string()
    .trim()
    .min(1, { message: 'Расскажите, чем занимается организация' })
    .min(L.descriptionMin, { message: `Опишите деятельность подробнее — не меньше ${L.descriptionMin} символов` })
    .max(L.descriptionMax, { message: `Описание — не длиннее ${L.descriptionMax} символов` }),
  sportIds: array(number().int().positive()),
  newSportNames: array(sportNameValidator).max(L.newSportNamesMax, {
    message: `Можно добавить не больше ${L.newSportNamesMax} своих видов спорта`,
  }),
  city: string()
    .trim()
    .max(L.cityMax, { message: `Название города — не длиннее ${L.cityMax} символов` }),
  contactEmail: string()
    .trim()
    .max(L.emailMax, { message: `Адрес почты — не длиннее ${L.emailMax} символов` })
    .refine(
      isEmptyOr((value) => emailFormat.safeParse(value).success),
      {
        message: 'Проверьте адрес почты, например: club@mail.ru',
      },
    ),
  contactPhone: string()
    .trim()
    .max(L.phoneMax, { message: `Телефон — не длиннее ${L.phoneMax} символов` })
    .refine(isEmptyOr(isValidContactPhone), {
      message: 'Укажите телефон цифрами, например: +7 900 123-45-67',
    }),
  website: string()
    .trim()
    .refine(
      isEmptyOr((value) => normalizeWebsiteUrl(value) !== null),
      {
        message: 'Укажите адрес сайта, например: example.ru',
      },
    )
    .refine(
      isEmptyOr((value) => (normalizeWebsiteUrl(value)?.length ?? 0) <= L.websiteMax),
      {
        message: `Адрес сайта — не длиннее ${L.websiteMax} символов`,
      },
    ),
};

export const SPORTS_REQUIRED_MESSAGE = 'Выберите хотя бы один вид спорта или добавьте свой';
export const SPORTS_LIMIT_MESSAGE = `Можно указать не больше ${L.sportsMax} видов спорта`;

/** Итоговое число видов спорта (из справочника + свои) — от 1 до 20; ошибка показывается у списка видов спорта. */
export const refineSportsCount = (
  values: { sportIds: number[]; newSportNames: string[] },
  ctx: RefinementCtx<{ sportIds: number[]; newSportNames: string[] }>,
) => {
  const total = new Set(values.sportIds).size + values.newSportNames.length;

  if (total < L.sportsMin) {
    ctx.addIssue({ code: 'custom', path: ['sportIds'], message: SPORTS_REQUIRED_MESSAGE });
  } else if (total > L.sportsMax) {
    ctx.addIssue({ code: 'custom', path: ['sportIds'], message: SPORTS_LIMIT_MESSAGE });
  }
};

export const organizationProfileFormSchema = object(organizationProfileShape).superRefine(refineSportsCount);

export type IOrganizationProfileFormValues = InferType<typeof organizationProfileFormSchema>;

export const organizationProfileFormInitialValues: IOrganizationProfileFormValues = {
  organizationName: '',
  description: '',
  sportIds: [],
  newSportNames: [],
  city: '',
  contactEmail: '',
  contactPhone: '',
  website: '',
};

const organizationProfileFormResolver = zodResolver(organizationProfileFormSchema);

export const useOrganizationProfileFormSchema = () => {
  return { schema: organizationProfileFormSchema, resolvedSchema: organizationProfileFormResolver };
};
