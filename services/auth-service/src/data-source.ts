import "reflect-metadata";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DataSource } from "typeorm";
import { buildPostgresOptions } from "./config/database.options";

const envFile = resolve(__dirname, "../.env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

/**
 * Источник данных для CLI TypeORM (`migration:run`, `migration:revert`).
 * Настройки подключения берутся из окружения и, если есть, из `.env`
 * сервиса — те же, что у приложения.
 */
export default new DataSource({
  ...buildPostgresOptions((name) => process.env[name]),
  migrationsRun: false,
});
