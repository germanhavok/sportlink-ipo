import { INestApplication } from "@nestjs/common";

/** Разрешает CORS с любых доменов, включая запросы с credentials. */
export function configureApp(app: INestApplication): void {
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
}
