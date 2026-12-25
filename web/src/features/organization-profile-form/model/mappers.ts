import type {
  IOrganization,
  IOrganizationProfileInput,
  IUpdateOrganizationRequest,
} from '@/shared/api/organizations/model/types';
import { normalizeWebsiteUrl } from '@/shared/lib/url';
import type { IOrganizationProfileFormValues } from './schema';
import { cleanSportName, normalizeSportName } from './sports';

const toOptionalText = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const toOptionalWebsite = (value: string): string | undefined => normalizeWebsiteUrl(value) ?? undefined;

const uniqueSportIds = (sportIds: number[]): number[] => Array.from(new Set(sportIds));

/** Свои названия без пустых строк и дубликатов (сравнение — как на бэкенде). */
const uniqueSportNames = (names: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const name of names) {
    const cleaned = cleanSportName(name);
    const key = normalizeSportName(name);
    if (cleaned !== '' && !seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result;
};

/**
 * Значения формы → профиль организации для регистрации (`OrganizationProfileInputDto`).
 * Незаполненные необязательные поля и пустые списки не отправляются.
 */
export const toOrganizationProfileInput = (values: IOrganizationProfileFormValues): IOrganizationProfileInput => {
  const profile: IOrganizationProfileInput = {
    name: values.organizationName.trim(),
    description: values.description.trim(),
  };

  const sportIds = uniqueSportIds(values.sportIds);
  if (sportIds.length > 0) {
    profile.sportIds = sportIds;
  }

  const newSportNames = uniqueSportNames(values.newSportNames);
  if (newSportNames.length > 0) {
    profile.newSportNames = newSportNames;
  }

  const city = toOptionalText(values.city);
  if (city !== undefined) {
    profile.city = city;
  }

  const contactEmail = toOptionalText(values.contactEmail);
  if (contactEmail !== undefined) {
    profile.contactEmail = contactEmail;
  }

  const contactPhone = toOptionalText(values.contactPhone);
  if (contactPhone !== undefined) {
    profile.contactPhone = contactPhone;
  }

  const website = toOptionalWebsite(values.website);
  if (website !== undefined) {
    profile.website = website;
  }

  return profile;
};

/**
 * Значения формы → `UpdateOrganizationDto`. Список `sportIds` отправляется всегда (в том числе пустым),
 * чтобы снятые в форме виды спорта убрались из профиля; очищенные необязательные поля — `null`.
 */
export const toUpdateOrganizationRequest = (values: IOrganizationProfileFormValues): IUpdateOrganizationRequest => {
  const request: IUpdateOrganizationRequest = {
    name: values.organizationName.trim(),
    description: values.description.trim(),
    sportIds: uniqueSportIds(values.sportIds),
    city: toOptionalText(values.city) ?? null,
    contactEmail: toOptionalText(values.contactEmail) ?? null,
    contactPhone: toOptionalText(values.contactPhone) ?? null,
    website: toOptionalWebsite(values.website) ?? null,
  };

  const newSportNames = uniqueSportNames(values.newSportNames);
  if (newSportNames.length > 0) {
    request.newSportNames = newSportNames;
  }

  return request;
};

/** Профиль организации → начальные значения формы редактирования. */
export const organizationToProfileFormValues = (organization: IOrganization): IOrganizationProfileFormValues => ({
  organizationName: organization.name,
  description: organization.description,
  sportIds: organization.sports.map((sport) => sport.id),
  newSportNames: [],
  city: organization.city ?? '',
  contactEmail: organization.contactEmail ?? '',
  contactPhone: organization.contactPhone ?? '',
  website: organization.website ?? '',
});
