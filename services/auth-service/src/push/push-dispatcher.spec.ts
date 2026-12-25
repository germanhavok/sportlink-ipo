import assert from "node:assert/strict";
import { Logger } from "@nestjs/common";
import { after, before, describe, it } from "node:test";
import {
  createInMemoryPersistence,
  FakeClock,
  InMemoryPersistence,
} from "../testing/in-memory-persistence";
import { PushDispatcher } from "./push-dispatcher";
import { PushMessage, PushSender, PushSendResult } from "./push-sender";
import { PushTokensRepository } from "./push-tokens.repository";

const MESSAGE: PushMessage = {
  id: "push-1",
  type: "event_changed",
  title: "Изменение",
  body: "Изменилось время встречи",
  link: "/events/17",
};

class RecordingSender implements PushSender {
  readonly calls: { tokens: string[]; message: PushMessage }[] = [];

  constructor(
    readonly enabled = true,
    private readonly result: () => Promise<PushSendResult> = async () => ({
      invalidTokens: [],
    }),
  ) {}

  send(tokens: string[], message: PushMessage): Promise<PushSendResult> {
    this.calls.push({ tokens: [...tokens].sort(), message });
    return this.result();
  }
}

async function addSession(
  persistence: InMemoryPersistence,
  clock: FakeClock,
  id: string,
  userId: number,
  token: string,
  ttlSeconds = 3600,
): Promise<void> {
  const now = clock.now();
  await persistence.sessions.create({
    id,
    userId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000),
  });
  await persistence.pushTokens.upsert({ sessionId: id, userId, token }, now);
}

describe("PushDispatcher", () => {
  const originalWarn = Logger.prototype.warn;

  before(() => {
    Logger.prototype.warn = () => undefined;
  });

  after(() => {
    Logger.prototype.warn = originalWarn;
  });

  it("отправляет только токенам активных сессий получателей", async () => {
    const clock = new FakeClock();
    const persistence = createInMemoryPersistence(clock);
    await addSession(persistence, clock, "s-active", 1, "t-active");
    await addSession(persistence, clock, "s-revoked", 1, "t-revoked");
    await persistence.sessions.revoke("s-revoked", clock.now());
    await addSession(persistence, clock, "s-expired", 1, "t-expired", 60);
    await addSession(persistence, clock, "s-second", 2, "t-second");
    await addSession(persistence, clock, "s-other", 3, "t-other");
    clock.advanceSeconds(60);
    const sender = new RecordingSender();
    const dispatcher = new PushDispatcher(
      persistence.pushTokens,
      sender,
      clock,
    );

    await dispatcher.dispatch([1, 2, 1], MESSAGE);

    assert.deepEqual(sender.calls, [
      { tokens: ["t-active", "t-second"], message: MESSAGE },
    ]);
  });

  it("удаляет токены, которые FCM признал недействительными", async () => {
    const clock = new FakeClock();
    const persistence = createInMemoryPersistence(clock);
    await addSession(persistence, clock, "s-1", 1, "t-valid");
    await addSession(persistence, clock, "s-2", 1, "t-invalid");
    const sender = new RecordingSender(true, async () => ({
      invalidTokens: ["t-invalid"],
    }));

    await new PushDispatcher(persistence.pushTokens, sender, clock).dispatch(
      [1],
      MESSAGE,
    );

    assert.equal(sender.calls.length, 1);
    assert.equal(await persistence.pushTokens.findBySession("s-2"), null);
    assert.equal(
      (await persistence.pushTokens.findBySession("s-1"))?.token,
      "t-valid",
    );
  });

  it("не отклоняется и не удаляет токены, если отправка упала", async () => {
    const clock = new FakeClock();
    const persistence = createInMemoryPersistence(clock);
    await addSession(persistence, clock, "s-1", 1, "t-1");
    const sender = new RecordingSender(true, async () => {
      throw new Error("FCM недоступен");
    });

    await new PushDispatcher(persistence.pushTokens, sender, clock).dispatch(
      [1],
      MESSAGE,
    );

    assert.equal(sender.calls.length, 1);
    assert.equal(
      (await persistence.pushTokens.findBySession("s-1"))?.token,
      "t-1",
    );
  });

  it("не отклоняется, если репозиторий токенов упал", async () => {
    const clock = new FakeClock();
    const failing = {
      findActiveTokens: async () => {
        throw new Error("БД недоступна");
      },
    } as unknown as PushTokensRepository;
    const sender = new RecordingSender();

    await new PushDispatcher(failing, sender, clock).dispatch([1], MESSAGE);

    assert.equal(sender.calls.length, 0);
  });

  it("не обращается к репозиторию, если отправка отключена", async () => {
    const clock = new FakeClock();
    let repositoryCalls = 0;
    const tokens = new Proxy({} as PushTokensRepository, {
      get: () => async () => {
        repositoryCalls += 1;
        return [];
      },
    });
    const sender = new RecordingSender(false);

    await new PushDispatcher(tokens, sender, clock).dispatch([1], MESSAGE);

    assert.equal(repositoryCalls, 0);
    assert.equal(sender.calls.length, 0);
  });

  it("не вызывает отправку без получателей и без активных токенов", async () => {
    const clock = new FakeClock();
    const persistence = createInMemoryPersistence(clock);
    const sender = new RecordingSender();
    const dispatcher = new PushDispatcher(
      persistence.pushTokens,
      sender,
      clock,
    );

    await dispatcher.dispatch([], MESSAGE);
    await dispatcher.dispatch([1, 2], MESSAGE);

    assert.equal(sender.calls.length, 0);
  });
});
