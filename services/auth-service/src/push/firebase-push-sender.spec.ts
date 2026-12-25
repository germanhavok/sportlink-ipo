import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  BatchResponse,
  MulticastMessage,
  SendResponse,
} from "firebase-admin/messaging";
import {
  buildMulticastMessage,
  FCM_MULTICAST_LIMIT,
  FirebasePushSender,
  MulticastClient,
  PUSH_TTL_SECONDS,
} from "./firebase-push-sender";
import { PushMessage } from "./push-sender";

const MESSAGE: PushMessage = {
  id: "push-1",
  type: "event_changed",
  title: "Изменение",
  body: "Изменилось время встречи",
  link: "/events/17",
};

function failure(code: string): SendResponse {
  return {
    success: false,
    error: { code, message: code },
  } as unknown as SendResponse;
}

const success: SendResponse = { success: true, messageId: "m" };

class FakeMulticastClient implements MulticastClient {
  readonly messages: MulticastMessage[] = [];

  constructor(
    private readonly respond: (tokens: string[]) => SendResponse[] = (tokens) =>
      tokens.map(() => success),
  ) {}

  async sendEachForMulticast(
    message: MulticastMessage,
  ): Promise<BatchResponse> {
    this.messages.push(message);
    const responses = this.respond(message.tokens);
    const successCount = responses.filter((r) => r.success).length;
    return {
      responses,
      successCount,
      failureCount: responses.length - successCount,
    };
  }
}

describe("buildMulticastMessage", () => {
  it("собирает data-only сообщение с высоким приоритетом и TTL", () => {
    const message = buildMulticastMessage(["t1", "t2"], MESSAGE);
    assert.deepEqual(message, {
      tokens: ["t1", "t2"],
      data: {
        id: "push-1",
        type: "event_changed",
        title: "Изменение",
        body: "Изменилось время встречи",
        link: "/events/17",
      },
      webpush: {
        headers: { Urgency: "high", TTL: String(PUSH_TTL_SECONDS) },
      },
    });
    assert.equal("notification" in message, false);
    assert.equal(
      "notification" in (message.webpush as Record<string, unknown>),
      false,
    );
  });

  it("заменяет отсутствующую ссылку пустой строкой", () => {
    assert.equal(
      buildMulticastMessage(["t1"], { ...MESSAGE, link: null }).data?.link,
      "",
    );
  });
});

describe("FirebasePushSender", () => {
  it("включён и режет токены на пачки по лимиту FCM", async () => {
    const client = new FakeMulticastClient();
    const sender = new FirebasePushSender(client);
    const tokens = Array.from(
      { length: FCM_MULTICAST_LIMIT + 1 },
      (_, index) => `t${index}`,
    );

    const result = await sender.send(tokens, MESSAGE);

    assert.equal(sender.enabled, true);
    assert.equal(FCM_MULTICAST_LIMIT, 500);
    assert.deepEqual(
      client.messages.map((message) => message.tokens.length),
      [500, 1],
    );
    assert.deepEqual(
      client.messages.flatMap((message) => message.tokens),
      tokens,
    );
    assert.equal(client.messages[1].data?.title, MESSAGE.title);
    assert.deepEqual(result, { invalidTokens: [] });
  });

  it("считает недействительными только незарегистрированные и неверные токены", async () => {
    const codes: Record<string, string> = {
      "t-unregistered": "messaging/registration-token-not-registered",
      "t-invalid": "messaging/invalid-registration-token",
      "t-unavailable": "messaging/server-unavailable",
      "t-internal": "messaging/internal-error",
    };
    const client = new FakeMulticastClient((tokens) =>
      tokens.map((token) => (codes[token] ? failure(codes[token]) : success)),
    );
    const tokens = [
      ...Array.from({ length: FCM_MULTICAST_LIMIT }, (_, i) => `ok${i}`),
      "t-unregistered",
      "t-unavailable",
      "t-invalid",
      "t-internal",
    ];

    const result = await new FirebasePushSender(client).send(tokens, MESSAGE);

    assert.equal(client.messages.length, 2);
    assert.deepEqual(result.invalidTokens, ["t-unregistered", "t-invalid"]);
  });

  it("пробрасывает ошибку пачки целиком", async () => {
    const client: MulticastClient = {
      sendEachForMulticast: async () => {
        throw new Error("Неверные учётные данные");
      },
    };
    await assert.rejects(
      new FirebasePushSender(client).send(["t1"], MESSAGE),
      /Неверные учётные данные/,
    );
  });

  it("без токенов не обращается к FCM", async () => {
    const client = new FakeMulticastClient();
    assert.deepEqual(await new FirebasePushSender(client).send([], MESSAGE), {
      invalidTokens: [],
    });
    assert.equal(client.messages.length, 0);
  });
});
