import type { components, paths } from '../../schema/auth-service';

export type IGetEventsQuery = NonNullable<paths['/api/v1/events']['get']['parameters']['query']>;

/** Выдача мероприятий: предстоящие или архив (`scope=past`). */
export type IEventsScope = NonNullable<IGetEventsQuery['scope']>;

/** Мероприятие публичной выдачи; `organization.verified` — признак проверенной организации. */
export type IListedEvent = components['schemas']['EventDto'];

export type IEventsPeriodQuery = Pick<
  IGetEventsQuery,
  | 'from'
  | 'to'
  | 'search'
  | 'specialGroupId'
  | 'sportId'
  | 'format'
  | 'registrationMode'
  | 'locationType'
  | 'beginnerFriendly'
  | 'near'
  | 'sort'
> & { from: string; to: string };

export interface IEventsPeriod {
  /** `distanceKm` — только при `near` и только у офлайна. */
  items: components['schemas']['EventDto'][];
  total: number;
  isTruncated: boolean;
}

/** Статус сообщения обсуждения; `deleted` (удалено автором) в сгенерированной схеме пока нет — договор 2.6. */
export type IEventCommentStatus = components['schemas']['CommentStatus'] | 'deleted';

/** Сообщение обсуждения под мероприятием (`EventCommentDto`); у скрытых и удалённых `body: null`. */
export type IEventComment = Omit<components['schemas']['EventCommentDto'], 'status'> & {
  status: IEventCommentStatus;
};

export interface IEventCommentsPage {
  items: IEventComment[];
  total: number;
  page: number;
  limit: number;
}

export type ICreateEventCommentBody = components['schemas']['CreateEventCommentDto'];
