import { HttpException, HttpStatus } from "@nestjs/common";

/**
 * Ошибка API с готовым сообщением для пользователя. Глобальный фильтр
 * отдаёт её `message` и `details` клиенту как есть, а сообщения прочих
 * `HttpException` заменяет на типовые русские тексты.
 */
export class ApiException extends HttpException {
  readonly details?: string[];

  constructor(status: HttpStatus, message: string, details?: string[]) {
    super(message, status);
    this.details = details;
  }

  static badRequest(message: string, details?: string[]): ApiException {
    return new ApiException(HttpStatus.BAD_REQUEST, message, details);
  }

  static unauthorized(message = "Требуется авторизация"): ApiException {
    return new ApiException(HttpStatus.UNAUTHORIZED, message);
  }

  static forbidden(message = "Недостаточно прав"): ApiException {
    return new ApiException(HttpStatus.FORBIDDEN, message);
  }

  static notFound(message: string): ApiException {
    return new ApiException(HttpStatus.NOT_FOUND, message);
  }

  static conflict(message: string): ApiException {
    return new ApiException(HttpStatus.CONFLICT, message);
  }
}
