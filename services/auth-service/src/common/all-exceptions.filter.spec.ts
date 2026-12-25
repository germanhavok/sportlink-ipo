import assert from "node:assert/strict";
import {
  ArgumentsHost,
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { describe, it } from "node:test";
import { ApiException } from "./api-exception";
import { AllExceptionsFilter, toErrorResponse } from "./all-exceptions.filter";

describe("toErrorResponse", () => {
  it("ApiException отдаёт своё сообщение и details", () => {
    assert.deepEqual(
      toErrorResponse(
        ApiException.badRequest("Некорректные данные", [
          "login: обязательное поле",
        ]),
      ),
      {
        statusCode: 400,
        error: "Bad Request",
        message: "Некорректные данные",
        details: ["login: обязательное поле"],
      },
    );
    assert.deepEqual(
      toErrorResponse(ApiException.conflict("Логин уже занят")),
      {
        statusCode: 409,
        error: "Conflict",
        message: "Логин уже занят",
      },
    );
  });

  it("встроенные исключения Nest получают русское сообщение по статусу", () => {
    assert.deepEqual(
      toErrorResponse(new NotFoundException("Cannot GET /nope")),
      {
        statusCode: 404,
        error: "Not Found",
        message: "Ресурс не найден",
      },
    );
    assert.deepEqual(
      toErrorResponse(new BadRequestException("Unexpected token } in JSON")),
      {
        statusCode: 400,
        error: "Bad Request",
        message: "Некорректный запрос",
      },
    );
    assert.equal(
      toErrorResponse(new PayloadTooLargeException()).message,
      "Слишком большой запрос",
    );
  });

  it("неизвестная ошибка — 500 без внутренних подробностей", () => {
    const body = toErrorResponse(new Error('relation "users" does not exist'));
    assert.deepEqual(body, {
      statusCode: 500,
      error: "Internal Server Error",
      message: "Внутренняя ошибка сервера",
    });
    assert.deepEqual(toErrorResponse("строка"), body);
  });
});

describe("AllExceptionsFilter", () => {
  function setup(headersSent = false) {
    const replies: Array<{ body: unknown; status: number }> = [];
    const adapterHost = {
      httpAdapter: {
        isHeadersSent: () => headersSent,
        reply: (_response: unknown, body: unknown, status: number) =>
          replies.push({ body, status }),
      },
    } as unknown as HttpAdapterHost;
    const host = {
      switchToHttp: () => ({ getResponse: () => ({}), getRequest: () => ({}) }),
    } as unknown as ArgumentsHost;
    const logged: string[] = [];
    const filter = new AllExceptionsFilter(adapterHost);
    Object.assign(filter, {
      logger: { error: (message: string) => logged.push(message) },
    });
    return { filter, host, replies, logged };
  }

  it("отвечает телом ErrorResponseDto с кодом ошибки и не логирует 4xx", () => {
    const { filter, host, replies, logged } = setup();
    filter.catch(ApiException.forbidden(), host);
    assert.deepEqual(logged, []);
    assert.deepEqual(replies, [
      {
        status: 403,
        body: {
          statusCode: 403,
          error: "Forbidden",
          message: "Недостаточно прав",
        },
      },
    ]);
  });

  it("логирует 5xx с исходной ошибкой, но клиенту отдаёт общее сообщение", () => {
    const { filter, host, replies, logged } = setup();
    filter.catch(new Error('relation "users" does not exist'), host);
    assert.deepEqual(logged, ['relation "users" does not exist']);
    assert.deepEqual(replies, [
      {
        status: 500,
        body: {
          statusCode: 500,
          error: "Internal Server Error",
          message: "Внутренняя ошибка сервера",
        },
      },
    ]);
  });

  it("не пишет ответ, если заголовки уже отправлены", () => {
    const { filter, host, replies } = setup(true);
    filter.catch(new Error("boom"), host);
    assert.deepEqual(replies, []);
  });
});
