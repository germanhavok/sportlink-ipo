import { Column, Entity, PrimaryColumn } from "typeorm";

/** Сохраняет результат пакетного повтора для безопасной повторной отправки запроса. */
@Entity("event_duplications")
export class EventDuplication {
  @PrimaryColumn({ type: "int", name: "organizer_user_id" })
  organizerUserId!: number;

  @PrimaryColumn({ type: "uuid", name: "request_id" })
  requestId!: string;

  @Column({ type: "text" })
  fingerprint!: string;

  @Column({ type: "int", array: true, name: "event_ids" })
  eventIds!: number[];
}
