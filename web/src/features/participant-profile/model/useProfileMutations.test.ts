import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import type { IProfile } from '@/shared/api/profile/model/types';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useProfileMutations } from './useProfileMutations';

const clients = vi.hoisted(() => ({ GET: vi.fn(), PATCH: vi.fn(), DELETE: vi.fn() }));

vi.mock('@/shared/api/client', () => ({ authApiClient: clients }));

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
};

const response = (data: IProfile) => ({ response: new Response(), data });

it('после задержанного PATCH перечитывает удалённый интерес и не восстанавливает отменённый GET', async () => {
  const initial: IProfile = {
    isPublic: false,
    preferredSpecialGroupIds: [],
    searchRadiusKm: 10,
    preferredTimeRanges: [],
    onboardingCompleted: false,
    onboardingCompletedAt: null,
    eventReminder24hEnabled: true,
    eventReminder1hEnabled: true,
    interests: [{ sport: { id: 1, name: 'Бег' }, level: null, roleCodes: [] }],
    missingSteps: ['times', 'radius', 'level'],
    completeness: 25,
  };
  const patchSnapshot = { ...initial, eventReminder24hEnabled: false };
  const current: IProfile = {
    ...patchSnapshot,
    interests: [],
    missingSteps: ['sports', 'times', 'radius'],
    completeness: 0,
  };
  const patch = deferred<ReturnType<typeof response>>();
  const cancelledGet = deferred<ReturnType<typeof response>>();
  const finalGet = deferred<ReturnType<typeof response>>();
  const patchStarted = deferred<void>();
  const deleteRefetchStarted = deferred<void>();
  clients.PATCH.mockImplementation(() => {
    patchStarted.resolve();
    return patch.promise;
  });
  clients.DELETE.mockResolvedValue({ response: new Response(null, { status: 204 }) });
  clients.GET.mockImplementationOnce(() => {
    deleteRefetchStarted.resolve();
    return cancelledGet.promise;
  }).mockImplementationOnce(() => finalGet.promise);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const options = getMyProfileQueryOptions();
  client.setQueryData(options.queryKey, initial);
  const observer = new QueryObserver(client, options);
  const unsubscribe = observer.subscribe(() => {});
  let mutations!: ReturnType<typeof useProfileMutations>;
  const Probe = () => {
    mutations = useProfileMutations();
    return null;
  };
  renderToString(createElement(QueryClientProvider, { client }, createElement(Probe)));

  try {
    const saving = mutations.updateProfile({ eventReminder24hEnabled: false });
    await patchStarted.promise;
    const removing = mutations.deleteInterest(1);
    await deleteRefetchStarted.promise;
    patch.resolve(response(patchSnapshot));
    await removing;
    finalGet.resolve(response(current));
    await saving;
    expect(clients.PATCH).toHaveBeenCalledWith('/api/v1/me/profile', { body: { eventReminder24hEnabled: false } });
    expect(client.getQueryData(options.queryKey)).toEqual(current);
    expect(clients.GET).toHaveBeenCalledTimes(2);
    cancelledGet.resolve(response(initial));
    await cancelledGet.promise;
    await Promise.resolve();
    expect(observer.getCurrentResult().data).toEqual(current);
  } finally {
    unsubscribe();
    client.clear();
  }
});
