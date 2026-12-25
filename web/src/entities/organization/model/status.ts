import type { IOrganizationStatus } from '@/shared/api/organizations/model/types';

export type IOrganizationStatusTone = 'warning' | 'success' | 'danger';

export interface IOrganizationStatusInfo {
  /** Короткая подпись статуса («На рассмотрении»). */
  label: string;
  /** Заголовок карточки статуса в кабинете. */
  title: string;
  /** Что этот статус значит для организации. */
  description: string;
  /** Что делать дальше. */
  nextStep: string;
  tone: IOrganizationStatusTone;
}

const ORGANIZATION_STATUS_INFO: Record<IOrganizationStatus, IOrganizationStatusInfo> = {
  pending: {
    label: 'На рассмотрении',
    title: 'Заявка на рассмотрении',
    description:
      'Администратор проверяет данные вашей организации. Пока заявка не одобрена, страница организации не видна другим людям.',
    nextStep:
      'Ничего делать не нужно — дождитесь решения, оно появится на этой странице. Если заметили ошибку в данных, исправьте её: заявка останется в очереди.',
    tone: 'warning',
  },
  approved: {
    label: 'Одобрена',
    title: 'Организация одобрена',
    description: 'Страница вашей организации опубликована: люди могут найти её и связаться с вами.',
    nextStep:
      'Следите, чтобы описание и контакты были актуальными. Изменения появляются на публичной странице сразу после сохранения.',
    tone: 'success',
  },
  rejected: {
    label: 'Отклонена',
    title: 'Заявка отклонена',
    description: 'Администратор отклонил заявку, поэтому страница организации не опубликована.',
    nextStep:
      'Исправьте данные с учётом причины отказа и отправьте заявку повторно — она снова попадёт на рассмотрение.',
    tone: 'danger',
  },
};

/** Человекочитаемое описание статуса допуска организации. */
export const getOrganizationStatusInfo = (status: IOrganizationStatus): IOrganizationStatusInfo =>
  ORGANIZATION_STATUS_INFO[status];

/** Текст причины отказа для показа: пустую или отсутствующую причину заменяем понятной фразой. */
export const getRejectionReasonText = (rejectionReason: string | null | undefined): string => {
  const reason = rejectionReason?.trim();
  return reason ? reason : 'Причина не указана. Проверьте описание и контакты организации и отправьте заявку повторно.';
};
