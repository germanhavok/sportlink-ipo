import assert from "node:assert/strict";
import { Logger } from "@nestjs/common";
import { describe, it } from "node:test";
import { PushPort } from "../push/push-dispatcher";
import { PushMessage } from "../push/push-sender";
import {
  createInMemoryPersistence,
  FakeClock,
} from "../testing/in-memory-persistence";
import { RecordingPushPort } from "../testing/recording-push-port";
import { NotificationType } from "./notification.entity";
import { NotifyInput } from "./notifications.port";
import { NotificationsService } from "./notifications.service";

const INPUT: NotifyInput = {
  userIds: [7, 8, 7],
  type: NotificationType.EventChanged,
  title: "Изменение",
  body: "Изменилось время встречи",
  link: "/events/17",
  payload: { eventId: 17 },
};

function setup(push: PushPort = new RecordingPushPort()) {
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  const notifications = new NotificationsService(
    persistence.notifications,
    clock,
    push,
  );
  return { persistence, notifications };
}

describe("Уведомления: пуш после фиксации транзакции", () => {
  it("после фиксации рассылает пуш уникальным получателям с полями уведомления", async () => {
    const push = new RecordingPushPort();
    const { persistence, notifications } = setup(push);

    await persistence.transactions.run(async (tx) => {
      await notifications.notify(tx, INPUT);
      assert.equal(push.dispatched.length, 0, "пуш до фиксации");
    });

    assert.equal(push.dispatched.length, 1);
    const [{ userIds, message }] = push.dispatched;
    assert.deepEqual(userIds, [7, 8]);
    assert.equal(message.type, NotificationType.EventChanged);
    assert.equal(message.title, "Изменение");
    assert.equal(message.body, "Изменилось время встречи");
    assert.equal(message.link, "/events/17");
    assert.match(message.id, /^[0-9a-f-]{36}$/);
  });

  it("передаёт link: null и выдаёт новый id на каждую рассылку", async () => {
    const push = new RecordingPushPort();
    const { persistence, notifications } = setup(push);
    const { link: _link, ...withoutLink } = INPUT;

    await persistence.transactions.run((tx) =>
      notifications.notify(tx, withoutLink),
    );
    await persistence.transactions.run((tx) =>
      notifications.notify(tx, withoutLink),
    );

    assert.equal(push.dispatched.length, 2);
    assert.equal(push.dispatched[0].message.link, null);
    assert.notEqual(
      push.dispatched[0].message.id,
      push.dispatched[1].message.id,
    );
  });

  it("не рассылает пуш, если транзакция откатилась после уведомления", async () => {
    const push = new RecordingPushPort();
    const { persistence, notifications } = setup(push);

    await assert.rejects(
      persistence.transactions.run(async (tx) => {
        await notifications.notify(tx, INPUT);
        throw new Error("Откат действия");
      }),
      /Откат действия/,
    );

    assert.deepEqual(push.dispatched, []);
    assert.equal(await persistence.notifications.unreadCount(7), 0);
  });

  it("вызывает рассылку после завершения работы транзакции, когда уведомление уже сохранено", async () => {
    const events: string[] = [];
    let unreadAtDispatch: number | null = null;
    const { persistence, notifications } = setup({
      dispatch: async (userIds: number[], _message: PushMessage) => {
        events.push("dispatch");
        unreadAtDispatch = await persistence.notifications.unreadCount(
          userIds[0],
        );
      },
    });

    await persistence.transactions.run(async (tx) => {
      await notifications.notify(tx, INPUT);
      events.push("work-end");
    });

    assert.deepEqual(events, ["work-end", "dispatch"]);
    assert.equal(unreadAtDispatch, 1);
  });

  it("ошибка рассылки не ломает зафиксированное действие", async () => {
    const originalError = Logger.prototype.error;
    Logger.prototype.error = () => undefined;
    try {
      const { persistence, notifications } = setup({
        dispatch: () => {
          throw new Error("Синхронный сбой");
        },
      });
      assert.equal(
        await persistence.transactions.run(async (tx) => {
          await notifications.notify(tx, INPUT);
          return "готово";
        }),
        "готово",
      );
      assert.equal(await persistence.notifications.unreadCount(8), 1);
    } finally {
      Logger.prototype.error = originalError;
    }
  });
});
