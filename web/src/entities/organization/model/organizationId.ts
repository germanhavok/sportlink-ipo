/** Максимум PostgreSQL `serial` (int4) — больших id у организаций не бывает. */
const MAX_ORGANIZATION_ID = 2_147_483_647;

/** id организации из сегмента URL или `null`, если это не целое положительное число. */
export const parseOrganizationId = (value: string | undefined): number | null => {
  if (!value || !/^\d+$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= MAX_ORGANIZATION_ID ? id : null;
};
