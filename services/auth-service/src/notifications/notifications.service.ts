import { Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { CLOCK, Clock } from "../common/clock";
import { toPageRequest } from "../common/pagination";
import { TransactionalRepositories } from "../persistence/transaction-runner";
import { PUSH_PORT, PushPort } from "../push/push-dispatcher";
import {
  NotificationListDto,
  NotificationsQueryDto,
} from "./notifications.dto";
import { NotificationsPort, NotifyInput } from "./notifications.port";
import {
  NOTIFICATIONS_REPOSITORY,
  NotificationsRepository,
} from "./notifications.repository";

/**
 * Создаёт уведомления в транзакции действия и раскрывает только уведомления
 * владельца. После фиксации транзакции дублирует уведомление пушем, не
 * дожидаясь доставки.
 */
@Injectable()
export class NotificationsService implements NotificationsPort {
  constructor(
    @Inject(NOTIFICATIONS_REPOSITORY)
    private readonly notifications: NotificationsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PUSH_PORT) private readonly push: PushPort,
  ) {}

  /**
   * Сохраняет по одному уведомлению на получателя через переданную
   * транзакцию и после её фиксации запускает рассылку пуша без ожидания.
   */
  async notify(
    tx: TransactionalRepositories,
    input: NotifyInput,
  ): Promise<void> {
    if (input.link != null && !/^\/(?!\/)/.test(input.link))
      throw new Error(
        "Ссылка уведомления должна быть относительным путём сайта",
      );
    const createdAt = this.clock.now();
    const userIds = [...new Set(input.userIds)];
    await tx.notifications.createMany(
      userIds.map((userId) => ({
        userId,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
        payload: input.payload ?? null,
        createdAt,
      })),
    );
    tx.afterCommit(() => {
      void this.push.dispatch(userIds, {
        id: randomUUID(),
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
      });
    });
  }

  /** Возвращает страницу уведомлений без внутреннего идентификатора получателя. */
  async list(
    userId: number,
    query: NotificationsQueryDto,
  ): Promise<NotificationListDto> {
    const page = toPageRequest(query);
    const result = await this.notifications.list({
      userId,
      unreadOnly: query.unreadOnly ?? false,
      ...page,
    });
    return {
      ...page,
      total: result.total,
      items: result.items.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        link: item.link,
        payload: item.payload,
        readAt: item.readAt?.toISOString() ?? null,
        createdAt: item.createdAt.toISOString(),
      })),
    };
  }

  async unreadCount(userId: number): Promise<{ count: number }> {
    return { count: await this.notifications.unreadCount(userId) };
  }

  /** Отмечает выбранные или все непрочитанные уведомления текущим временем. */
  markRead(userId: number, ids?: number[]): Promise<void> {
    return this.notifications.markRead(userId, ids, this.clock.now());
  }
}
