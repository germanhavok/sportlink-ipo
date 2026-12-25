import { NestFactory } from "@nestjs/core";
import { OpenAPIObject } from "@nestjs/swagger";
import { resolve } from "node:path";
import { AppModule } from "../app.module";
import { createOpenApiDocument } from "../app.setup";

export const OPENAPI_FILE_PATH = resolve(__dirname, "../../openapi.json");

/**
 * Строит OpenAPI-документ без подключения к БД: приложение создаётся в
 * режиме `preview`, в котором Nest не создаёт провайдеры (TypeORM не
 * подключается) и не вызывает хуки жизненного цикла.
 *
 * @returns документ, прошедший JSON-сериализацию, — ровно то, что пишется в `openapi.json`
 */
export async function buildOpenApiDocument(): Promise<OpenAPIObject> {
  const app = await NestFactory.create(AppModule, {
    preview: true,
    logger: false,
    abortOnError: false,
  });
  const document = createOpenApiDocument(app);
  return JSON.parse(JSON.stringify(document)) as OpenAPIObject;
}

export function serializeOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
