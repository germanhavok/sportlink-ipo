import assert from "node:assert/strict";
import { Logger } from "@nestjs/common";
import { describe, it } from "node:test";
import { PushConfig } from "../config/push.config";
import { createPushSender } from "./create-push-sender";
import { DisabledPushSender, PushSender } from "./push-sender";

const CONFIG: PushConfig = {
  projectId: "championship-test",
  clientEmail: "push@championship-test.iam.gserviceaccount.com",
  privateKey: "-----BEGIN PRIVATE KEY-----\nbroken\n-----END PRIVATE KEY-----",
};

function recordingLogger() {
  const messages: { level: string; text: string }[] = [];
  const logger = {
    log: (text: string) => messages.push({ level: "log", text }),
    warn: (text: string) => messages.push({ level: "warn", text }),
    error: (text: string) => messages.push({ level: "error", text }),
  } as unknown as Logger;
  return { logger, messages };
}

describe("createPushSender: статус пушей при старте", () => {
  it("сообщает об успешной инициализации с проектом и аккаунтом", () => {
    const { logger, messages } = recordingLogger();
    const enabled: PushSender = {
      enabled: true,
      send: async () => ({ invalidTokens: [] }),
    };
    assert.equal(
      createPushSender(CONFIG, logger, () => enabled),
      enabled,
    );
    assert.deepEqual(messages, [
      {
        level: "log",
        text: "Пуш-уведомления включены: FCM, проект championship-test, аккаунт push@championship-test.iam.gserviceaccount.com",
      },
    ]);
  });

  it("без конфига сообщает, что пуши отключены", () => {
    const { logger, messages } = recordingLogger();
    const sender = createPushSender(null, logger, () => {
      throw new Error("не должен вызываться");
    });
    assert.ok(sender instanceof DisabledPushSender);
    assert.deepEqual(
      messages.map((message) => message.level),
      ["warn"],
    );
  });

  it("при битом ключе не роняет сервис, отключает пуши и не пишет ключ в лог", () => {
    const { logger, messages } = recordingLogger();
    const sender = createPushSender(CONFIG, logger);
    assert.ok(sender instanceof DisabledPushSender);
    assert.equal(sender.enabled, false);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].level, "error");
    assert.match(messages[0].text, /не удалось инициализировать Firebase/);
    assert.doesNotMatch(messages[0].text, /broken|BEGIN PRIVATE KEY/);
  });
});
