import { EMutationEnum } from '@/shared/lib/constants/mutationEnum';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { type MutationObserverOptions, mutationOptions, type QueryClient } from '@tanstack/react-query';
import { authApiClient } from '../../client';
import { getApiErrorStatus } from '../../errors';
import { invalidateOrganizerEvent } from '../../events/api/invalidateOrganizerEvent';
import { handleTanstackApiResponse } from '../../handleResponse';
import type { IAcceptInviteBody, IInviteParticipation } from '../model/types';

/** Принимает приглашение (`POST /invites/{token}/accept`, 200): участие сразу `confirmed`, без заявки. */
export const postAcceptInvite = async (token: string, body: IAcceptInviteBody = {}): Promise<IInviteParticipation> =>
  handleTanstackApiResponse(
    await authApiClient.POST('/api/v1/invites/{token}/accept', { params: { path: { token } }, body }),
  );

/** Обновляет карточки, состав, мои записи и превью ссылки после подтверждения участия по приглашению. */
export const invalidateAfterAcceptInvite = (queryClient: QueryClient, eventId: number, token: string) =>
  Promise.all([
    invalidateOrganizerEvent(queryClient, eventId),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMyParticipations] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetRecommendedEvents] }),
    queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetInvite, token] }),
  ]);

type IOptions = Omit<
  MutationObserverOptions<IInviteParticipation, Error, IAcceptInviteBody | undefined>,
  'mutationKey' | 'mutationFn'
>;

/**
 * Возвращаемый промис держит мутацию «в процессе», пока кэш не обновится: кнопка не нажмётся дважды.
 * 409/403/404 — ссылка или места изменились: превью перечитывается, чтобы страница показала актуальную причину.
 */
export const getPostAcceptInviteMutationOptions = (
  queryClient: QueryClient,
  token: string,
  additionalOptions?: IOptions,
) =>
  mutationOptions({
    mutationKey: [EMutationEnum.AcceptInvite, token],
    mutationFn: (body: IAcceptInviteBody | undefined) => postAcceptInvite(token, body),
    ...additionalOptions,
    onSuccess: async (...args) => {
      await invalidateAfterAcceptInvite(queryClient, args[0].eventId, token);
      return additionalOptions?.onSuccess?.(...args);
    },
    onError: (...args) => {
      const status = getApiErrorStatus(args[0]);
      if (status === 409 || status === 403 || status === 404) {
        void queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetInvite, token] });
      }
      return additionalOptions?.onError?.(...args);
    },
  });
