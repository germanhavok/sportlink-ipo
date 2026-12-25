import { NestExpressApplication } from "@nestjs/platform-express";
import { INestApplication } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from "@nestjs/swagger";
import {
  ACCESS_TOKEN_SECURITY,
  REFRESH_TOKEN_SECURITY,
} from "./auth/auth.decorators";
import { AllExceptionsFilter } from "./common/all-exceptions.filter";
import { createValidationPipe } from "./common/validation";

export const SWAGGER_UI_PATH = "api/v1/auth/docs";
export const SWAGGER_JSON_PATH = "api/v1/auth/docs-json";

/**
 * Разрешает CORS с любых доменов, подключает валидацию и фильтр ошибок. Вызывается и в
 * `main.ts`, и в HTTP-тестах, чтобы тесты проверяли то же поведение.
 */
export function configureApp(app: INestApplication): void {
  // 1 MiB binary photo in base64 plus bounded text/JSON overhead.
  (app as NestExpressApplication).useBodyParser("json", { limit: "1500kb" });
  app.enableCors({
    origin: true,
    credentials: true,
    methods: [
      "GET",
      "HEAD",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
      "TRACE",
      "CONNECT",
    ],
  });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter(app.get(HttpAdapterHost)));
}

/**
 * Строит OpenAPI-документ сервиса по декораторам контроллеров и DTO.
 * Приложение может быть создано в режиме `preview` — без подключения к БД.
 * Пустые `info.contact`, `tags` и `servers`, которые добавляет
 * `DocumentBuilder`, из документа убираются.
 */
export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle("auth-service")
    .setDescription(
      "Аутентификация, аккаунты, организации и справочник видов спорта",
    )
    .setVersion("1.0.0")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Access-токен",
      },
      ACCESS_TOKEN_SECURITY,
    )
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Refresh-токен",
      },
      REFRESH_TOKEN_SECURITY,
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);
  return omitEmptyDefaults(document);
}

function omitEmptyDefaults(document: OpenAPIObject): OpenAPIObject {
  const { tags, servers, ...rest } = document;
  const { contact, ...info } = document.info;
  return {
    ...rest,
    info:
      contact && Object.keys(contact).length > 0 ? { ...info, contact } : info,
    ...(tags && tags.length > 0 ? { tags } : {}),
    ...(servers && servers.length > 0 ? { servers } : {}),
  };
}

/**
 * Публикует Swagger UI на `/api/v1/auth/docs` и JSON-документ на
 * `/api/v1/auth/docs-json`.
 */
export function setupSwagger(app: INestApplication): void {
  SwaggerModule.setup(SWAGGER_UI_PATH, app, createOpenApiDocument(app), {
    jsonDocumentUrl: SWAGGER_JSON_PATH,
    raw: ["json"],
  });
}
