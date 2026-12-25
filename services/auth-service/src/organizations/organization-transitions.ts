import { ApiException } from "../common/api-exception";
import { OrganizationStatus } from "./organization-status.enum";
import { OrganizationChanges } from "./organizations.repository";

const APPROVABLE: ReadonlySet<OrganizationStatus> = new Set([
  OrganizationStatus.Pending,
  OrganizationStatus.Rejected,
]);
const REJECTABLE: ReadonlySet<OrganizationStatus> = new Set([
  OrganizationStatus.Pending,
  OrganizationStatus.Approved,
]);

/**
 * Возвращает изменения для одобрения организации администратором.
 * Одобрить можно из `pending` и `rejected`; причина отказа очищается.
 *
 * @throws ApiException 409, если организация уже одобрена
 */
export function approveTransition(
  status: OrganizationStatus,
  adminId: number,
  now: Date,
): OrganizationChanges {
  if (!APPROVABLE.has(status)) {
    throw ApiException.conflict("Организация уже одобрена");
  }
  return {
    status: OrganizationStatus.Approved,
    rejectionReason: null,
    reviewedByUserId: adminId,
    reviewedAt: now,
  };
}

/**
 * Возвращает изменения для отказа в допуске. Отклонить можно из `pending`
 * и `approved`.
 *
 * @throws ApiException 409, если организация уже отклонена
 */
export function rejectTransition(
  status: OrganizationStatus,
  adminId: number,
  reason: string,
  now: Date,
): OrganizationChanges {
  if (!REJECTABLE.has(status)) {
    throw ApiException.conflict("Организация уже отклонена");
  }
  return {
    status: OrganizationStatus.Rejected,
    rejectionReason: reason,
    reviewedByUserId: adminId,
    reviewedAt: now,
  };
}

/**
 * Возвращает изменения статуса при правке профиля владельцем: из
 * `rejected` профиль уходит на повторную модерацию в `pending` с очисткой
 * решения администратора. В `pending` и `approved` статус не меняется.
 */
export function resubmitTransition(
  status: OrganizationStatus,
): OrganizationChanges {
  if (status !== OrganizationStatus.Rejected) {
    return {};
  }
  return {
    status: OrganizationStatus.Pending,
    rejectionReason: null,
    reviewedByUserId: null,
    reviewedAt: null,
  };
}
