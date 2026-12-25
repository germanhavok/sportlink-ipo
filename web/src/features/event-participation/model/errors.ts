import { getApiErrorMessage, getApiErrorStatus } from '@/shared/api/errors';

/** Отказ в записи из-за ограничения организатора: 403 с сообщением «Организатор ограничил вашу запись». */
export const isBannedJoinError = (error: unknown): boolean =>
  getApiErrorStatus(error) === 403 && getApiErrorMessage(error, '').includes('ограничил');
