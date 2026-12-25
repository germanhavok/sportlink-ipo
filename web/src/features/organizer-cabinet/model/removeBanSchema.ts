import { string } from 'zod';

export const REMOVE_REASON_MIN_LENGTH = 5;
export const BAN_REASON_MAX_LENGTH = 500;

const TOO_SHORT_MESSAGE = `Напишите причину — минимум ${REMOVE_REASON_MIN_LENGTH} символов. Участник увидит её в уведомлении.`;
const TOO_LONG_MESSAGE = (max: number) => `Не больше ${max} символов`;

/**
 * Причина исключения: обязательна, 5..500 символов после обрезки пробелов.
 * Участник увидит её в статусе «Организатор исключил вас» и в уведомлении.
 */
export const removeReasonSchema = string()
  .trim()
  .min(REMOVE_REASON_MIN_LENGTH, { message: TOO_SHORT_MESSAGE })
  .max(500, { message: TOO_LONG_MESSAGE(500) });

/** Причина блокировки: необязательна, до 500 символов после обрезки; пустая не отправляется. */
export const banReasonSchema = string()
  .trim()
  .max(BAN_REASON_MAX_LENGTH, {
    message: TOO_LONG_MESSAGE(BAN_REASON_MAX_LENGTH),
  });

/** Тело запроса блокировки: пустая причина не отправляется (сервер сохранит `null`). */
export const buildBanBody = (reason: string): { reason: string } | Record<string, never> => {
  const trimmed = reason.trim();
  return trimmed ? { reason: trimmed } : {};
};

export type IParticipationAction = 'remove' | 'ban' | 'unban';

/**
 * Какие действия доступны организатору по записи участника.
 * Исключить можно только активную запись (записан / заявка / лист ожидания);
 * заблокировать — любого участника в списке, включая уже исключённых (запрет повторной записи).
 */
export const getParticipationActions = (
  status: 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'removed' | 'waitlisted',
): Record<IParticipationAction, boolean> => ({
  remove: status === 'pending' || status === 'confirmed' || status === 'waitlisted',
  ban: true,
  unban: false,
});
