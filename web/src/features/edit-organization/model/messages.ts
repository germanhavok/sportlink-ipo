import type { IOrganizationStatus } from '@/shared/api/organizations/model/types';

export const RESUBMIT_NOTICE =
  'После сохранения заявка снова уйдёт на рассмотрение администратору. Решение появится на этой странице.';

/** Подпись кнопки сохранения: для отклонённой заявки сохранение = повторная подача. */
export const getSaveButtonLabel = (status: IOrganizationStatus): string =>
  status === 'rejected' ? 'Отправить на повторное рассмотрение' : 'Сохранить изменения';

/** Сообщение после успешного сохранения профиля. */
export const getOrganizationSavedMessage = (
  previousStatus: IOrganizationStatus,
  currentStatus: IOrganizationStatus,
): string => {
  if (previousStatus === 'rejected' && currentStatus === 'pending') {
    return 'Заявка отправлена на повторное рассмотрение. Решение администратора появится на этой странице.';
  }

  if (currentStatus === 'approved') {
    return 'Изменения сохранены и уже видны на публичной странице организации.';
  }

  return 'Изменения сохранены.';
};
