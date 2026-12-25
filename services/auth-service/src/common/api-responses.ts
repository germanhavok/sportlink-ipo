import { applyDecorators } from "@nestjs/common";
import { ApiResponse } from "@nestjs/swagger";
import { ErrorResponseDto } from "./error-response.dto";

export const ERROR_DESCRIPTIONS = {
  400: "Некорректные данные",
  401: "Не авторизован",
  403: "Недостаточно прав",
  404: "Не найдено",
  409: "Конфликт состояния",
  413: "Фото или запрос слишком большого размера",
  412: "Версия ресурса устарела",
  428: "Требуется If-Match",
  503: "Хранилище временно недоступно",
} as const;

type ErrorStatus = keyof typeof ERROR_DESCRIPTIONS;

/**
 * Документирует ответы-ошибки метода телом `ErrorResponseDto`.
 *
 * @param statuses коды ошибок; описание берётся из `ERROR_DESCRIPTIONS`
 * @param overrides описания, отличающиеся от стандартных, например для 409
 */
export function ApiErrors(
  statuses: readonly ErrorStatus[],
  overrides: Partial<Record<ErrorStatus, string>> = {},
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: overrides[status] ?? ERROR_DESCRIPTIONS[status],
        type: ErrorResponseDto,
      }),
    ),
  );
}
