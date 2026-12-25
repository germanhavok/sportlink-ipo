import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  BeforeApplicationShutdown,
} from "@nestjs/common";
import { EventRemindersService } from "./event-reminders.service";

/** Запускает последовательный poll сразу и через 30 секунд после завершения предыдущего. */
@Injectable()
export class EventRemindersWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(EventRemindersWorker.name);
  private timer?: ReturnType<typeof setTimeout>;
  private active?: Promise<void>;
  private stopped = false;

  constructor(private readonly reminders: EventRemindersService) {}

  /** Начинает обработку после инициализации приложения, не блокируя HTTP startup. */
  onApplicationBootstrap(): void {
    void this.tick();
  }

  /** Сериализует локальные вызовы; ошибки логирует и повторяет обработку на следующем poll. */
  tick(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.active) return this.active;
    if (this.timer) clearTimeout(this.timer);
    this.active = this.reminders
      .processDue()
      .then(() => undefined)
      .catch((error: unknown) => {
        this.logger.error(
          "Не удалось обработать напоминания мероприятий",
          error instanceof Error ? error.stack : String(error),
        );
      })
      .finally(() => {
        this.active = undefined;
        if (!this.stopped) {
          this.timer = setTimeout(() => {
            void this.tick();
          }, 30_000);
          this.timer.unref();
        }
      });
    return this.active;
  }

  /** Останавливает таймер и дожидается текущей транзакционной порции перед закрытием БД. */
  async beforeApplicationShutdown(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    await this.active;
  }
}
