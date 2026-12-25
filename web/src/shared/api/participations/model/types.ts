import type { components, paths } from '../../schema/auth-service';

/** Запись текущего пользователя вместе с мероприятием (`GET /me/participations`). */
export type IMyParticipation = components['schemas']['MyParticipationDto'];

/** Сохранённый сервером ответ на «Понравилось?». */
export type IEventRating = NonNullable<IMyParticipation['rating']>;

export type IMyParticipationPage = components['schemas']['MyParticipationPageDto'];

export type IMyParticipationsQuery = NonNullable<paths['/api/v1/me/participations']['get']['parameters']['query']>;

/** Вкладка списка: предстоящие или прошедшие мероприятия. */
export type IMyParticipationsScope = components['schemas']['ParticipationScope'];
