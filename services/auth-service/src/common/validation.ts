import { ValidationError, ValidationPipe } from "@nestjs/common";
import { ApiException } from "./api-exception";

export const VALIDATION_FAILED_MESSAGE = "Некорректные данные";

const UNKNOWN_FIELD_MESSAGE = "неизвестное поле";
const INVALID_BODY_MESSAGE = "некорректное тело запроса";

/**
 * Разворачивает дерево ошибок `class-validator` в плоский список строк
 * вида `organization.name: длина должна быть не меньше 2 символов`.
 * Путь вложенных полей и индексы массивов склеиваются через точку.
 */
export function flattenValidationErrors(
  errors: readonly ValidationError[],
  parentPath = "",
): string[] {
  const result: string[] = [];
  for (const error of errors) {
    const path = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    for (const [constraint, message] of Object.entries(
      error.constraints ?? {},
    )) {
      if (constraint === "whitelistValidation") {
        result.push(`${path}: ${UNKNOWN_FIELD_MESSAGE}`);
      } else if (constraint === "unknownValue") {
        result.push(INVALID_BODY_MESSAGE);
      } else {
        result.push(path ? `${path}: ${message}` : message);
      }
    }
    if (error.children && error.children.length > 0) {
      result.push(...flattenValidationErrors(error.children, path));
    }
  }
  return result;
}

/**
 * Создаёт глобальный `ValidationPipe`: отбрасывает и запрещает неописанные
 * поля, преобразует вход в DTO и останавливается на первой ошибке поля.
 * Ошибки валидации превращаются в 400 с общим сообщением и `details` по полям.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    stopAtFirstError: true,
    exceptionFactory: (errors: ValidationError[]) =>
      ApiException.badRequest(
        VALIDATION_FAILED_MESSAGE,
        flattenValidationErrors(errors),
      ),
  });
}
