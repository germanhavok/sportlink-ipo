import { Controller, Get, HttpStatus, Res } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { StatusSettableResponse } from "../common/http-response";

interface PostgresCheck {
  status: "ok" | "fail";
  latencyMs?: number;
  error?: string;
}

/**
 * Проверка доступности PostgreSQL для readiness-проб. При недоступности БД
 * отвечает 503 с результатами проверок; тело формируется здесь, а не
 * глобальным фильтром ошибок, чтобы сохранить формат `{status, checks}`.
 */
@ApiExcludeController()
@Controller()
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get("health/db")
  async checkDb(@Res({ passthrough: true }) response: StatusSettableResponse) {
    const check = await this.checkPostgres();
    if (check.status !== "ok") {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
      return { status: "error", checks: { postgres: check } };
    }
    return { status: "ok", checks: { postgres: check } };
  }

  private async checkPostgres(): Promise<PostgresCheck> {
    const started = Date.now();
    try {
      await this.dataSource.query("SELECT 1");
      return { status: "ok", latencyMs: Date.now() - started };
    } catch (error) {
      return {
        status: "fail",
        error: error instanceof Error ? error.message : "unknown error",
      };
    }
  }
}
