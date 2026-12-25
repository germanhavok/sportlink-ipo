export const VERIFIED_ORGANIZATION_LABEL = 'Проверенная организация';

/**
 * Проверена ли организация мероприятия. Бэкенд отдаёт `organization.verified`; без организации
 * (мероприятие частного лица) решает страница организации: публичный профиль
 * существует только у одобренной организации, поэтому переданное значение по умолчанию — её статус.
 */
export const isEventOrganizationVerified = (
  event: { organization?: { verified: boolean } | null },
  organizationApproved: boolean,
): boolean => (event.organization ? event.organization.verified : organizationApproved);
