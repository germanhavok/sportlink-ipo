import { PushPort } from "../push/push-dispatcher";
import { PushMessage } from "../push/push-sender";

/** Запоминает рассылки пушей вместо отправки в FCM. */
export class RecordingPushPort implements PushPort {
  readonly dispatched: { userIds: number[]; message: PushMessage }[] = [];

  async dispatch(userIds: number[], message: PushMessage): Promise<void> {
    this.dispatched.push({ userIds, message });
  }
}
