import { describe, expect, it } from 'vitest';
import { parseOrganizationId } from './organizationId';
import { getOrganizationStatusInfo, getRejectionReasonText } from './status';

describe('getOrganizationStatusInfo', () => {
  it('даёт человекочитаемые подписи статусов', () => {
    expect(getOrganizationStatusInfo('pending').label).toBe('На рассмотрении');
    expect(getOrganizationStatusInfo('approved').label).toBe('Одобрена');
    expect(getOrganizationStatusInfo('rejected').label).toBe('Отклонена');
  });

  it('связывает статус с цветом карточки', () => {
    expect(getOrganizationStatusInfo('pending').tone).toBe('warning');
    expect(getOrganizationStatusInfo('approved').tone).toBe('success');
    expect(getOrganizationStatusInfo('rejected').tone).toBe('danger');
  });

  it('для каждого статуса объясняет, что делать дальше', () => {
    for (const status of ['pending', 'approved', 'rejected'] as const) {
      const info = getOrganizationStatusInfo(status);
      expect(info.title.length).toBeGreaterThan(0);
      expect(info.description.length).toBeGreaterThan(0);
      expect(info.nextStep.length).toBeGreaterThan(0);
    }
    expect(getOrganizationStatusInfo('rejected').nextStep).toContain('повторно');
  });
});

describe('getRejectionReasonText', () => {
  it('возвращает причину отказа без пробелов по краям', () => {
    expect(getRejectionReasonText('  Не указаны контакты  ')).toBe('Не указаны контакты');
  });

  it('подставляет понятный текст, если причины нет', () => {
    expect(getRejectionReasonText(null)).toContain('Причина не указана');
    expect(getRejectionReasonText('   ')).toContain('Причина не указана');
  });
});

describe('parseOrganizationId', () => {
  it('принимает целые положительные числа', () => {
    expect(parseOrganizationId('1')).toBe(1);
    expect(parseOrganizationId('2147483647')).toBe(2147483647);
  });

  it('отклоняет всё остальное', () => {
    expect(parseOrganizationId('0')).toBeNull();
    expect(parseOrganizationId('-1')).toBeNull();
    expect(parseOrganizationId('1.5')).toBeNull();
    expect(parseOrganizationId('abc')).toBeNull();
    expect(parseOrganizationId('2147483648')).toBeNull();
    expect(parseOrganizationId('')).toBeNull();
    expect(parseOrganizationId(undefined)).toBeNull();
  });
});
