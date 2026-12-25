import { ApiError } from '@/shared/api/errors';
import { describe, expect, it } from 'vitest';
import { getInvitationButtonView, getInvitationErrorState } from './invitationState';

describe('кнопка «Пригласить»', () => {
  it('после приглашения не нажимается повторно и сообщает результат', () => {
    const view = getInvitationButtonView({ status: 'sent' });

    expect(view).toMatchObject({ label: 'Приглашение отправлено', isDisabled: true, tone: 'success' });
    expect(view.statusText).not.toBeNull();
  });

  it('409 блокирует кнопку с объяснением сервера, остальные ошибки оставляют повтор', () => {
    const conflict = getInvitationErrorState(new ApiError({ status: 409, message: 'Этого участника уже пригласили' }));
    expect(getInvitationButtonView(conflict)).toMatchObject({
      isDisabled: true,
      statusText: 'Этого участника уже пригласили',
    });

    const failure = getInvitationErrorState(new ApiError({ status: 503, message: 'Сервис временно недоступен' }));
    expect(getInvitationButtonView(failure)).toMatchObject({ label: 'Попробовать ещё раз', isDisabled: false });
  });
});
