export enum ERoutesEnum {
  Home = '/',
  ForYou = '/for-you',
  Register = '/register',
  MyOrganization = '/my-organization',
  Organizations = '/organizations',
  Events = '/events',
  Sports = '/sports',
  CreateEvent = '/events/new',
  MyEvents = '/my-events',
  MyParticipations = '/my/participations',
  Profile = '/profile',
  Welcome = '/welcome',
  Invite = '/invite',
  Feed = '/feed',
}

/** Страница собственного мероприятия с редактированием и публикацией. */
export const getMyEventRoute = (id: number) => `${ERoutesEnum.MyEvents}/${id}`;

/** Параметр, по которому страница управления показывает подтверждение сохранения после редактора. */
export const MY_EVENT_SAVED_PARAM = 'saved';

export const getMyEventSavedRoute = (id: number) => `${getMyEventRoute(id)}?${MY_EVENT_SAVED_PARAM}=1`;

/** Публичная страница мероприятия для переходов из подборок и личного кабинета. */
export const getPublicEventRoute = (id: number) => `${ERoutesEnum.Events}/${id}`;

/** Публичная страница участника, открытая им в настройках публикации. */
export const getPublicProfileRoute = (id: number) => `/people/${id}`;

/** Публичная страница организации. */
export const getOrganizationRoute = (id: number) => `${ERoutesEnum.Organizations}/${id}`;

/** Публичная страница мероприятия. */
export const getEventRoute = (id: number) => `${ERoutesEnum.Events}/${id}`;

/** Страница принятия приглашения по ссылке; токен — base64url, поэтому кодирование его не меняет. */
export const getInviteRoute = (token: string) => `${ERoutesEnum.Invite}/${encodeURIComponent(token)}`;

/** Страница вида спорта. */
export const getSportRoute = (id: number) => `${ERoutesEnum.Sports}/${id}`;

/** Route Handler, который удаляет куки сессии и перенаправляет на главную (см. `src/app/api/v1/panic-logout`). */
export const PANIC_LOGOUT_URL = '/api/v1/panic-logout';
