import { TransactionalRepositories } from "../persistence/transaction-runner";
import { NewNotification } from "./notifications.repository";

export interface NotifyInput extends Omit<
  NewNotification,
  "userId" | "createdAt" | "link" | "payload"
> {
  userIds: number[];
  link?: string | null;
  payload?: Record<string, unknown> | null;
}

/** Создаёт уведомления через репозитории транзакции вызывающего действия. */
export interface NotificationsPort {
  notify(tx: TransactionalRepositories, input: NotifyInput): Promise<void>;
}
export const NOTIFICATIONS_PORT = Symbol("NOTIFICATIONS_PORT");
