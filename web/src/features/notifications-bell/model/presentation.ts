import type { INotification } from '@/shared/api/notifications/model/types';
import { ERoutesEnum } from '@/shared/lib/constants/routesEnum';
import { formatDateTime, getBrowserTimeZone } from '@/shared/lib/event-time';
import { CircleCheck, EyeSlash } from '@gravity-ui/icons';

export const formatUnreadCount = (count: number) => (count > 99 ? '99+' : String(count));

/** Показывает время сегодняшнего уведомления или дату и время более раннего в часовом поясе браузера. */
export const formatNotificationTime = (createdAt: string, now = new Date(), timeZone = getBrowserTimeZone()) => {
  const day = formatDateTime(createdAt, { timeZone, mode: 'input' }).slice(0, 10);
  if (!day) return 'Время неизвестно';
  const today = day === formatDateTime(now, { timeZone, mode: 'input' }).slice(0, 10);
  return formatDateTime(createdAt, {
    timeZone,
    options: today
      ? { hour: '2-digit', minute: '2-digit' }
      : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
  });
};

/** Сохраняет серверный порядок внутри групп «Сегодня» и «Ранее». */
export const groupNotifications = (items: INotification[], now = new Date(), timeZone = getBrowserTimeZone()) =>
  [
    {
      title: 'Сегодня',
      items: items.filter(
        (item) =>
          formatDateTime(item.createdAt, { timeZone, mode: 'input' }).slice(0, 10) ===
          formatDateTime(now, { timeZone, mode: 'input' }).slice(0, 10),
      ),
    },
    {
      title: 'Ранее',
      items: items.filter(
        (item) =>
          formatDateTime(item.createdAt, { timeZone, mode: 'input' }).slice(0, 10) !==
          formatDateTime(now, { timeZone, mode: 'input' }).slice(0, 10),
      ),
    },
  ].filter((group) => group.items.length > 0);

/** Ведёт результат проверки публичной страницы в её редактор; для остальных уведомлений пропускает только безопасные ссылки сайта. */
export const getNotificationHref = (link: string | null, type?: INotification['type']) => {
  if (type === 'public_profile_approved' || type === 'public_profile_hidden')
    return `${ERoutesEnum.Profile}?tab=public`;
  if (!link || !link.startsWith('/') || link.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(link)) return null;
  const base = 'https://notifications.local';
  try {
    const url = new URL(link, base);
    return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
};

/** Отмечает уведомления о публичной странице, сохраняя заголовок и текст сервера в самой карточке. */
export const getNotificationCategory = (type: INotification['type']) => {
  if (type === 'public_profile_approved') return { label: 'Публичная страница', Icon: CircleCheck };
  if (type === 'public_profile_hidden') return { label: 'Публичная страница', Icon: EyeSlash };
  return null;
};
