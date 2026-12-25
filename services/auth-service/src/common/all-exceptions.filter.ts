import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { STATUS_CODES } from "node:http";
import { ApiException } from "./api-exception";
import { ErrorResponseDto } from "./error-response.dto";

const DEFAULT_MESSAGES: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: "Некорректный запрос",
  [HttpStatus.UNAUTHORIZED]: "Требуется авторизация",
  [HttpStatus.FORBIDDEN]: "Недостаточно прав",
  [HttpStatus.NOT_FOUND]: "Ресурс не найден",
  [HttpStatus.METHOD_NOT_ALLOWED]: "Метод не поддерживается",
  [HttpStatus.NOT_ACCEPTABLE]: "Формат ответа не поддерживается",
  [HttpStatus.CONFLICT]: "Конфликт состояния",
  [HttpStatus.PAYLOAD_TOO_LARGE]: "Слишком большой запрос",
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: "Неподдерживаемый тип содержимого",
  [HttpStatus.UNPROCESSABLE_ENTITY]: "Запрос не может быть обработан",
  [HttpStatus.TOO_MANY_REQUESTS]: "Слишком много запросов, попробуйте позже",
  [HttpStatus.SERVICE_UNAVAILABLE]: "Сервис временно недоступен",
};

const INTERNAL_ERROR_MESSAGE = "Внутренняя ошибка сервера";

/**
 * Преобразует любое исключение в тело `ErrorResponseDto`. Сообщение
 * `ApiException` сохраняется, для прочих `HttpException` подставляется типовой
 * русский текст по статусу, а неизвестные ошибки превращаются в 500 без
 * внутренних подробностей.
 */
export function toErrorResponse(exception: unknown): ErrorResponseDto {
  if (
    exception instanceof Error &&
    "type" in exception &&
    exception.type === "entity.too.large"
  ) {
    return {
      statusCode: 413,
      error: reasonPhrase(413),
      message: "Слишком большой запрос. Фото должно быть не больше 1 МБ.",
    };
  }
  if (exception instanceof ApiException) {
    const status = exception.getStatus();
    const body: ErrorResponseDto = {
      statusCode: status,
      error: reasonPhrase(status),
      message: exception.message,
    };
    if (exception.details && exception.details.length > 0) {
      body.details = [...exception.details];
    }
    return body;
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    return {
      statusCode: status,
      error: reasonPhrase(status),
      message:
        DEFAULT_MESSAGES[status] ??
        (status >= 500 ? INTERNAL_ERROR_MESSAGE : "Ошибка запроса"),
    };
  }
  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    error: reasonPhrase(HttpStatus.INTERNAL_SERVER_ERROR),
    message: INTERNAL_ERROR_MESSAGE,
  };
}

function reasonPhrase(status: number): string {
  return STATUS_CODES[status] ?? "Error";
}

/**
 * Глобальный фильтр: отвечает на любую ошибку телом `ErrorResponseDto`
 * (см. `toErrorResponse`) и пишет в лог ошибки со статусом 5xx вместе со стеком.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = toErrorResponse(exception);
    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error
          ? exception.message
          : "Необработанная ошибка",
        exception instanceof Error ? exception.stack : undefined,
      );
    }
    const { httpAdapter } = this.httpAdapterHost;
    const response = host.switchToHttp().getResponse<unknown>();
    if (httpAdapter.isHeadersSent(response)) {
      return;
    }
    httpAdapter.reply(response, body, body.statusCode);
  }
}
