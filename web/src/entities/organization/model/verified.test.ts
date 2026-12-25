import { describe, expect, it } from 'vitest';
import { isEventOrganizationVerified } from './verified';

describe('значок «Проверенная организация» у мероприятия', () => {
  it('берёт признак из организации мероприятия, а без неё — статус страницы', () => {
    expect(isEventOrganizationVerified({ organization: { verified: true } }, false)).toBe(true);
    expect(isEventOrganizationVerified({ organization: { verified: false } }, true)).toBe(false);
    expect(isEventOrganizationVerified({}, true)).toBe(true);
    expect(isEventOrganizationVerified({ organization: null }, false)).toBe(false);
  });
});
