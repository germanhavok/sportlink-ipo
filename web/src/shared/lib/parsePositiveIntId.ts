/** Максимум PostgreSQL `serial` (int4) — больших id в базе не бывает. */
const MAX_INT4_ID = 2_147_483_647;

/** id из сегмента URL или `null`, если это не целое положительное число в пределах int4. */
export const parsePositiveIntId = (value: string | undefined): number | null => {
  if (!value || !/^\d+$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= MAX_INT4_ID ? id : null;
};
