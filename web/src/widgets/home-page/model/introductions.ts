import type { IPublicOrganization } from '@/shared/api/organizations/model/types';
import type { IFeaturedPerson } from '@/shared/api/publicProfiles/types';

/** Сколько историй участников показывает главная под основными блоками. */
export const HOME_STORIES_LIMIT = 2;

export interface IOrganizationPanelInput {
  /** Одобренные организации из публичного каталога; `undefined`, пока ответа нет. */
  organizations: IPublicOrganization[] | undefined;
  isPending: boolean;
  isError: boolean;
  /** `true` — гость, `false` — вошедший или сессию не удалось проверить, `undefined` — сессия ещё загружается. */
  isGuest: boolean | undefined;
  /** Случайное число из `[0, 1)` для выбора среди одинаково заполненных организаций. */
  sample: number;
}

export type IOrganizationPanelState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'organization'; organization: IPublicOrganization }
  | { kind: 'invite' }
  | { kind: 'hidden' };

/** Считает, насколько полно организация рассказала о себе: описание, город и виды спорта. */
const getOrganizationCompleteness = (organization: IPublicOrganization) =>
  Number(Boolean(organization.description.trim())) +
  Number(Boolean(organization.city?.trim())) +
  Number(organization.sports.length > 0);

/**
 * Выбирает организацию для знакомства: среди самых полно заполненных — случайную,
 * чтобы главная не показывала всегда одну и ту же. Пустой список — `null`.
 */
export const pickIntroducedOrganization = (
  organizations: IPublicOrganization[] | undefined,
  sample: number,
): IPublicOrganization | null => {
  const items = organizations ?? [];
  if (items.length === 0) return null;
  const highest = Math.max(...items.map(getOrganizationCompleteness));
  const candidates = items.filter((organization) => getOrganizationCompleteness(organization) === highest);
  const index = Math.min(candidates.length - 1, Math.max(0, Math.floor(sample * candidates.length)));
  return candidates[index];
};

/**
 * Определяет, что показывает панель «Здравствуйте, мы — …». Настоящая организация видна всем;
 * без организаций гость получает приглашение зарегистрировать свою, а вошедшему панель не показывается —
 * вымышленную компанию не подставляем.
 */
export const resolveOrganizationPanel = ({
  organizations,
  isPending,
  isError,
  isGuest,
  sample,
}: IOrganizationPanelInput): IOrganizationPanelState => {
  const organization = pickIntroducedOrganization(organizations, sample);
  if (organization) return { kind: 'organization', organization };
  if (isPending) return { kind: 'loading' };
  if (isError) return { kind: 'error' };
  if (isGuest === undefined) return { kind: 'loading' };
  return isGuest ? { kind: 'invite' } : { kind: 'hidden' };
};

/** Собирает до двух букв названия для монограммы организации без логотипа. */
export const getMonogram = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

/** Человек для блока «Живой пример» рядом с квизом: первый одобренный профиль выдачи с непустым отзывом. */
export const selectSpotlightPerson = (people: IFeaturedPerson[] | undefined): IFeaturedPerson | null =>
  (people ?? []).find((person) => person.quote.trim().length > 0) ?? null;

/**
 * Отбирает истории успеха: только одобренные публичные профили из `featured-people` с непустым отзывом.
 * Первого из них уже показывает «Живой пример» рядом с квизом, поэтому он не повторяется.
 * Нет таких профилей — пустой список, и блок на главной не рисуется.
 */
export const selectSuccessStories = (people: IFeaturedPerson[] | undefined): IFeaturedPerson[] =>
  (people ?? []).filter((person) => person.quote.trim().length > 0).slice(1, HOME_STORIES_LIMIT + 1);
