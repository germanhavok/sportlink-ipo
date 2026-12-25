import { PublicProfileSettings } from '@/features/author-posts/ui/PublicProfileSettings';
import { buildReminderUpdate } from '@/features/participant-profile/model/requests';
import { useProfileMutations } from '@/features/participant-profile/model/useProfileMutations';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import type { IProfile } from '@/shared/api/profile/model/types';
import { socialKeys } from '@/shared/api/social';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const clients = vi.hoisted(() => ({ GET: vi.fn(), PATCH: vi.fn() }));
const button = vi.hoisted(() => ({ press: () => {} }));
vi.mock('@/shared/api/client', () => ({ authApiClient: clients }));
vi.mock('@/shared/lib/env', () => ({ env: {} }));
vi.mock('@heroui/react', () => ({
  Button: ({ onPress }: { onPress: () => void }) => {
    button.press = onPress;
    return null;
  },
}));
vi.mock('@/shared/ui/ErrorAlert', () => ({ ErrorAlert: () => null }));
vi.mock('@/shared/ui/Skeleton', () => ({ Skeleton: () => null }));
vi.mock('@/shared/ui/TransitionLink', () => ({ TransitionLink: () => null }));

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};
const response = (data: IProfile) => ({ response: new Response(), data });

it.each([
  ['privacy', 'success'],
  ['privacy', 'failure'],
  ['specialGroups', 'success'],
  ['specialGroups', 'failure'],
])('сохраняет opt-out при параллельном PATCH %s и refetch %s', async (setting, outcome) => {
  clients.GET.mockReset();
  clients.PATCH.mockReset();
  const initial: IProfile = {
    isPublic: true,
    preferredSpecialGroupIds: [],
    searchRadiusKm: 10,
    preferredTimeRanges: [],
    onboardingCompleted: false,
    onboardingCompletedAt: null,
    eventReminder24hEnabled: true,
    eventReminder1hEnabled: true,
    interests: [],
    missingSteps: ['sports', 'times', 'radius'],
    completeness: 0,
  };
  const stalePublicity = {
    ...initial,
    isPublic: setting === 'privacy' ? false : initial.isPublic,
    preferredSpecialGroupIds: setting === 'specialGroups' ? [7] : [],
  };
  const current = { ...stalePublicity, eventReminder24hEnabled: false };
  const publicityResponse = deferred<ReturnType<typeof response>>();
  const publicityStarted = deferred<void>();
  const finalGetStarted = deferred<void>();
  const finalGet = deferred<ReturnType<typeof response>>();
  clients.PATCH.mockImplementationOnce(() => {
    publicityStarted.resolve();
    return publicityResponse.promise;
  }).mockResolvedValue(response(current));
  clients.GET.mockResolvedValueOnce(response(current)).mockImplementationOnce(() => {
    finalGetStarted.resolve();
    return finalGet.promise;
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const options = getMyProfileQueryOptions({ retry: false });
  client.setQueryData(options.queryKey, initial);
  client.setQueryData([...socialKeys.all, 'private-after-toggle'], { title: 'Former public post' });
  const observer = new QueryObserver(client, options);
  const unsubscribe = observer.subscribe(() => {});
  const publicitySettled = deferred<void>();
  const unsubscribeMutations = client.getMutationCache().subscribe(({ mutation }) => {
    if (mutation?.state.status === 'success' && mutation.state.data === stalePublicity) publicitySettled.resolve();
  });
  let reminders!: ReturnType<typeof useProfileMutations>;
  const Probe = () => {
    reminders = useProfileMutations();
    return createElement(PublicProfileSettings, { isPublic: true });
  };
  renderToString(createElement(QueryClientProvider, { client }, createElement(Probe)));

  try {
    if (setting === 'privacy') button.press();
    else void reminders.updateProfile({ preferredSpecialGroupIds: [7] });
    await publicityStarted.promise;
    await reminders.updateProfile({ eventReminder24hEnabled: false });
    expect(client.getQueryData(options.queryKey)).toEqual(current);
    publicityResponse.resolve(response(stalePublicity));
    await Promise.race([finalGetStarted.promise, publicitySettled.promise]);
    if (setting === 'privacy') expect(client.getQueriesData({ queryKey: socialKeys.all })).toEqual([]);
    expect(client.getQueryData(options.queryKey)).toEqual(current);
    if (outcome === 'failure') finalGet.reject(new Error('Не удалось обновить профиль'));
    else finalGet.resolve(response(current));
    await publicitySettled.promise;
    expect(client.getQueryData(options.queryKey)).toEqual(current);
    expect(clients.GET).toHaveBeenCalledTimes(2);
    const nextValues = { ...client.getQueryData<IProfile>(options.queryKey)!, eventReminder1hEnabled: false };
    clients.GET.mockResolvedValue(response(nextValues));
    await reminders.updateProfile(buildReminderUpdate(nextValues));
    expect(clients.PATCH).toHaveBeenLastCalledWith('/api/v1/me/profile', {
      body: { eventReminder24hEnabled: false, eventReminder1hEnabled: false },
    });
  } finally {
    unsubscribe();
    unsubscribeMutations();
    client.clear();
  }
});
