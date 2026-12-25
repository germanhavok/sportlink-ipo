import type { IEventDto, IParticipationDto } from '@/entities/event';
import type { IMe } from '@/shared/api/auth/model/types';
import type { IJoinEventBody } from '@/shared/api/events/api/postJoinEvent';

/** Поля карточки мероприятия, нужные блоку записи. */
export type IParticipationEvent = Pick<
  IEventDto,
  'id' | 'status' | 'startsAt' | 'endsAt' | 'registrationMode' | 'spotsLeft' | 'waitlistEnabled'
> &
  Partial<
    Pick<IEventDto, 'joinState' | 'applicationQuestion' | 'cancelReason' | 'moderationReason' | 'allowLateJoin'>
  > & {
    organizer: Pick<IEventDto['organizer'], 'id'>;
    myParticipation?: IParticipationDto | null;
    isBanned?: boolean;
  };

/** Зритель: `null` — гость. */
export type IParticipationViewer = Pick<IMe, 'id' | 'role'> | null;

/** Состояние блока записи; каждому соответствует один вид блока и свой набор действий. */
export type IParticipationState =
  | 'guest'
  | 'non_participant_role'
  | 'author'
  | 'can_join'
  | 'can_apply'
  | 'late_join'
  | 'confirmed'
  | 'pending'
  | 'waitlisted'
  | 'rejected'
  | 'removed'
  | 'cancelled'
  | 'banned'
  | 'full'
  | 'started'
  | 'event_cancelled'
  | 'event_removed'
  | 'event_past';

/**
 * `login` — открыть вход с возвратом; `join` — записаться; `apply` — открыть окно заявки; `cancel` — отменить запись
 * (с подтверждением); `withdraw` — отозвать заявку (с подтверждением); `cabinet` — ссылка в кабинет автора.
 */
export type IParticipationActionKind = 'login' | 'join' | 'apply' | 'cancel' | 'withdraw' | 'cabinet';

export interface IParticipationAction {
  kind: IParticipationActionKind;
  label: string;
}

export type IParticipationTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface IParticipationView {
  state: IParticipationState;
  /** Заголовок состояния, например «✔ Вы записаны». */
  title: string;
  /** Пояснение и причина решения; пустая строка, если добавить нечего. */
  description: string;
  tone: IParticipationTone;
  primaryAction?: IParticipationAction;
  secondaryAction?: IParticipationAction;
}

export interface IParticipationViewOptions {
  /** Ограничение, полученное при попытке записи до обновления карточки. */
  isBanned?: boolean;
  /** Момент сравнения со временем мероприятия. */
  now: Date;
}

/** Данные окна заявки / записи, уходящие в `POST /events/{id}/participation`. */
export type IJoinPayload = IJoinEventBody;
