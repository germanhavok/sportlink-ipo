import { Page } from "../common/pagination";
import { ActivityEvent } from "./activity-event.entity";
import { EventFilter, EventValues } from "./events.types";
import { EventTeam } from "./event-composition.entity";
import { EventDuplication } from "./event-duplication.entity";

export type NewEventTeam = Pick<
  EventTeam,
  "name" | "capacity" | "captainUserId" | "lookingFor"
>;
export type EventTeamChanges = Pick<EventTeam, "name" | "lookingFor">;

/**
 * Хранилище событий (активностей). Чтение возвращает событие с
 * загруженными связями `sport` и `organizer`. Изменение выполняется
 * атомарно с проверкой владельца и версии ресурса.
 */
export interface EventsRepository {
  /** Сериализует запросы с одним ключом и читает результат внутри текущей транзакции. */
  findDuplication(
    organizerUserId: number,
    requestId: string,
  ): Promise<EventDuplication | null>;
  /** Сохраняет ключ и идентификаторы вместе с созданными мероприятиями. */
  saveDuplication(duplication: EventDuplication): Promise<void>;
  /** Создаёт команду и её слоты в текущей транзакции под блокировкой мероприятия. */
  createTeam(event: ActivityEvent, values: NewEventTeam): Promise<EventTeam>;
  /** Меняет только название и объявление команды под той же блокировкой. */
  updateTeam(
    eventId: number,
    teamId: number,
    changes: Partial<EventTeamChanges>,
  ): Promise<EventTeam>;
  /** Читает событие любого статуса; блокировка допускается только внутри транзакции. */
  findById(id: number, lock?: boolean): Promise<ActivityEvent | null>;
  /** Опубликованное событие по идентификатору для публичной выдачи. */
  findPublic(id: number): Promise<ActivityEvent | null>;
  /**
   * Постраничный список. Без `ownerId` возвращает только опубликованные
   * события, с `ownerId` — все состояния указанного организатора.
   */
  list(filter: EventFilter, ownerId?: number): Promise<Page<ActivityEvent>>;
  /** Возвращает все состояния с периодом начала и порядком dateOrder; без него новые по созданию первыми. */
  listForAdmin(filter: EventFilter): Promise<Page<ActivityEvent>>;
  /** Атомарно модерирует событие под блокировкой без проверки автора. */
  moderate(
    id: number,
    change: (current: ActivityEvent) => ActivityEvent,
  ): Promise<ActivityEvent>;
  /** Создаёт опубликованную встречу первой версии для пользователя или его организации. */
  create(
    values: EventValues,
    organizerUserId: number,
    organizationId?: number | null,
  ): Promise<ActivityEvent>;
  /**
   * Изменяет событие в транзакции с блокировкой строки: проверяет
   * владельца (null — административная правка), версию ресурса и применяет
   * правку из `change`. Если `change` вернул тот же объект, запись
   * не выполняется (идемпотентный no-op).
   */
  mutate(
    id: number,
    ownerId: number | null,
    expectedVersion: number,
    change: (current: ActivityEvent) => ActivityEvent | Promise<ActivityEvent>,
  ): Promise<ActivityEvent>;
}

export const EVENTS_REPOSITORY = Symbol("EVENTS_REPOSITORY");
