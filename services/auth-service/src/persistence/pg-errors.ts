import { QueryFailedError } from "typeorm";

const PG_UNIQUE_VIOLATION = "23505";

/**
 * Проверяет, что запрос упал на нарушении уникальности в PostgreSQL
 * (код `23505`), например при параллельной вставке одинакового логина.
 */
export function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError: unknown = error.driverError;
  return (
    typeof driverError === "object" &&
    driverError !== null &&
    (driverError as { code?: unknown }).code === PG_UNIQUE_VIOLATION
  );
}

const PG_FOREIGN_KEY_VIOLATION = "23503";

/**
 * Проверяет, что запрос упал на нарушении внешнего ключа в PostgreSQL
 * (код `23503`), например если связанную строку удалили параллельно.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError: unknown = error.driverError;
  return (
    typeof driverError === "object" &&
    driverError !== null &&
    (driverError as { code?: unknown }).code === PG_FOREIGN_KEY_VIOLATION
  );
}
