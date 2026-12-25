import { describe, expect, it } from 'vitest';
import { getOrganizationSavedMessage, getSaveButtonLabel } from './messages';

describe('getSaveButtonLabel', () => {
  it('для отклонённой заявки сохранение — повторная подача', () => {
    expect(getSaveButtonLabel('rejected')).toBe('Отправить на повторное рассмотрение');
    expect(getSaveButtonLabel('pending')).toBe('Сохранить изменения');
    expect(getSaveButtonLabel('approved')).toBe('Сохранить изменения');
  });
});

describe('getOrganizationSavedMessage', () => {
  it('rejected → pending: заявка отправлена повторно', () => {
    expect(getOrganizationSavedMessage('rejected', 'pending')).toContain('повторное рассмотрение');
  });

  it('approved: изменения сразу на публичной странице', () => {
    expect(getOrganizationSavedMessage('approved', 'approved')).toContain('публичной странице');
  });

  it('pending: просто сохранено', () => {
    expect(getOrganizationSavedMessage('pending', 'pending')).toBe('Изменения сохранены.');
  });
});
