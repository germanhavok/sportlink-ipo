import { PARTICIPATION_BANNED_TEXT } from '@/entities/event/model/labels';
import type {
  IParticipationAction,
  IParticipationEvent,
  IParticipationView,
  IParticipationViewer,
  IParticipationViewOptions,
} from './types';

const action = (kind: IParticipationAction['kind'], label: string): IParticipationAction => ({ kind, label });

const view = (
  state: IParticipationView['state'],
  tone: IParticipationView['tone'],
  title: string,
  description = '',
  primaryAction?: IParticipationAction,
  secondaryAction?: IParticipationAction,
): IParticipationView => ({
  state,
  title,
  description,
  tone,
  ...(primaryAction ? { primaryAction } : {}),
  ...(secondaryAction ? { secondaryAction } : {}),
});

const withReason = (prefix: string, reason: string | null | undefined) =>
  reason?.trim() ? `${prefix}: ${reason.trim()}` : '';

/**
 * Вид блока записи по карточке мероприятия, зрителю и моменту `options.now`. Чистая функция: время только из options.
 * Приоритет: статус мероприятия → завершено → гость → роль/автор → бан → запись пользователя → доступность записи.
 */
export const getParticipationView = (
  event: IParticipationEvent,
  viewer: IParticipationViewer,
  options: IParticipationViewOptions,
): IParticipationView => {
  const now = options.now.getTime();

  if (event.status === 'cancelled') {
    return view(
      'event_cancelled',
      'warning',
      'Мероприятие отменено',
      withReason('Причина', event.cancelReason) || 'Организатор отменил это мероприятие.',
    );
  }
  if (event.status !== 'published') {
    return view(
      'event_removed',
      'danger',
      'Мероприятие снято с публикации',
      withReason('Причина', event.moderationReason) || 'Модератор снял это мероприятие с публикации.',
    );
  }

  const startsAt = new Date(event.startsAt).getTime();
  const endsAt = new Date(event.endsAt ?? event.startsAt).getTime();
  if (endsAt <= now) {
    return view('event_past', 'neutral', 'Мероприятие уже прошло', 'Запись закрыта.');
  }

  if (!viewer) {
    return view(
      'guest',
      'neutral',
      'Запись на мероприятие',
      'Войдите в аккаунт, чтобы записаться.',
      action('login', 'Войти, чтобы записаться'),
    );
  }

  if (viewer.id === event.organizer.id) {
    return view(
      'author',
      'neutral',
      'Это ваше мероприятие',
      'Участниками и заявками можно управлять в кабинете.',
      action('cabinet', 'Открыть в кабинете'),
    );
  }
  if (viewer.role !== 'user') {
    return view('non_participant_role', 'neutral', 'Записываться могут только участники');
  }

  const started = startsAt <= now;
  const lateOpen =
    event.joinState === 'started_late_join_open' || (event.allowLateJoin === true && event.joinState !== 'closed');
  const hasSpots = event.spotsLeft == null || event.spotsLeft > 0;
  const isApplication = event.registrationMode === 'application';
  const registrationOpen = event.joinState !== 'closed' && (!started || lateOpen);
  // Заявка место не занимает (02, 2.4): лимит мест и лист ожидания касаются только свободной записи
  const hasRoom = isApplication || hasSpots;
  const joinable = registrationOpen && (hasRoom || event.waitlistEnabled);
  const joinAction = (label: string) => action(isApplication ? 'apply' : 'join', label);

  const participation = event.myParticipation;
  const status = participation?.status;

  if (event.isBanned) {
    return view('banned', 'danger', PARTICIPATION_BANNED_TEXT);
  }

  switch (status) {
    case 'confirmed':
      return view(
        'confirmed',
        'success',
        '✔ Вы записаны',
        '',
        started ? undefined : action('cancel', 'Отменить запись'),
      );
    case 'pending':
      return view(
        'pending',
        'warning',
        '⏳ Заявка на рассмотрении',
        'Организатор скоро ответит.',
        started ? undefined : action('withdraw', 'Отозвать заявку'),
      );
    case 'waitlisted':
      return view(
        'waitlisted',
        'warning',
        'В листе ожидания',
        participation?.waitlistPosition ? `Ваше место в очереди: ${participation.waitlistPosition}.` : '',
        started ? undefined : action('cancel', 'Выйти из листа ожидания'),
      );
    default:
      break;
  }

  if (options.isBanned) {
    return view('banned', 'danger', PARTICIPATION_BANNED_TEXT);
  }

  switch (status) {
    case 'rejected':
      return view(
        'rejected',
        'danger',
        '✖ Заявка отклонена',
        withReason('Причина', participation?.decisionReason) || 'Организатор не указал причину.',
        joinable ? action('apply', 'Подать снова') : undefined,
      );
    case 'removed':
      return view(
        'removed',
        'danger',
        'Организатор исключил вас',
        withReason('Причина', participation?.decisionReason) || 'Организатор не указал причину.',
        joinable ? joinAction('Записаться снова') : undefined,
      );
    case 'cancelled':
      return view('cancelled', 'neutral', 'Запись отменена', '', joinable ? joinAction('Записаться снова') : undefined);
    default:
      break;
  }

  if (!registrationOpen) {
    return view(
      'started',
      'neutral',
      started ? 'Мероприятие уже началось' : 'Запись закрыта',
      started ? 'Присоединиться уже нельзя.' : 'Организатор закрыл запись.',
    );
  }
  if (!hasRoom) {
    if (!event.waitlistEnabled) {
      return view('full', 'neutral', 'Мест нет', 'Все места заняты.');
    }
    return view(
      isApplication ? 'can_apply' : 'can_join',
      'warning',
      'Все места заняты',
      'Можно встать в лист ожидания — вам сообщат, если место освободится.',
      joinAction('Встать в лист ожидания'),
    );
  }
  if (started) {
    return view(
      'late_join',
      'success',
      'Уже идёт — можно присоединиться',
      '',
      joinAction(isApplication ? 'Подать заявку' : 'Записаться'),
    );
  }
  return isApplication
    ? view(
        'can_apply',
        'neutral',
        'Запись по заявке',
        'Организатор рассмотрит вашу заявку.',
        action('apply', 'Подать заявку'),
      )
    : view('can_join', 'neutral', 'Запись открыта', '', action('join', 'Записаться'));
};
