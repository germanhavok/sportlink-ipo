import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { configureApp, setupSwagger } from "./app.setup";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configureApp(app);
  setupSwagger(app);
  const port = process.env.PORT ? Number(process.env.PORT) : 3001;
  await app.listen(port, "0.0.0.0");
  console.log(`auth-service listening on ${port}`);
}
bootstrap();
