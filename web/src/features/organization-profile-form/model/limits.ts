/** Ограничения профиля организации из контракта auth-service (`OrganizationProfileInputDto`). */
export const ORGANIZATION_LIMITS = {
  nameMin: 2,
  nameMax: 150,
  descriptionMin: 10,
  descriptionMax: 2000,
  cityMax: 100,
  emailMax: 254,
  phoneMax: 32,
  websiteMax: 300,
  sportsMin: 1,
  sportsMax: 20,
  newSportNamesMax: 5,
  sportNameMin: 2,
  sportNameMax: 60,
} as const;
