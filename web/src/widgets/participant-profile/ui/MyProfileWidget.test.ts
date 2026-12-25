import { useProfileMutations } from '@/features/participant-profile/model/useProfileMutations';
import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import type { IProfile } from '@/shared/api/profile/model/types';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { MyProfileWidget } from './MyProfileWidget';

const clients = vi.hoisted(() => ({ GET: vi.fn(), PATCH: vi.fn() }));
const errorView = vi.hoisted(() => ({ retry: () => {} }));

vi.mock('@/shared/api/client', () => ({ authApiClient: clients, authApiClientNoAuth: { GET: vi.fn() } }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('tab=settings') }));
vi.mock('@/features/participant-profile', () => ({
  ProfileEditor: () => 'loaded-editor',
  ProfileEditorSkeleton: () => 'loading-skeleton',
  OnboardingWizardSkeleton: () => 'loading-skeleton',
}));
vi.mock('@/features/public-profile', () => ({ PublicProfileEditor: () => 'public-editor' }));
vi.mock('./ProfileOverview', () => ({ ProfileOverview: () => 'loaded-overview' }));
vi.mock('./ParticipantOnly', () => ({ ParticipantOnly: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/shared/ui/Skeleton', () => ({ Skeleton: () => 'loading-skeleton' }));
vi.mock('@/shared/ui/TransitionLink', () => ({ TransitionLink: () => null }));
vi.mock('./ProfileLoadError', () => ({
  ProfileLoadError: ({ onRetry }: { onRetry: () => void }) => {
    errorView.retry = onRetry;
    return 'profile-load-error';
  },
}));

it('сохраняет ветку редактора при ошибке настоящего post-PATCH GET и retry, но не скрывает первичную ошибку', async () => {
  const initial: IProfile = {
    isPublic: false,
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
  const saved = { ...initial, eventReminder24hEnabled: false };
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retryDelay: 0, retryOnMount: false } },
  });
  const profileOptions = getMyProfileQueryOptions();
  const sportsOptions = getSportsQueryOptions();
  const renderWidget = () =>
    renderToString(createElement(QueryClientProvider, { client }, createElement(MyProfileWidget)));
  const failure = {
    response: new Response(null, { status: 503 }),
    error: { statusCode: 503, message: 'Временно недоступно' },
  };
  let unsubscribe = () => {};

  try {
    expect(renderWidget()).toContain('loading-skeleton');
    clients.GET.mockResolvedValue(failure);
    await expect(client.fetchQuery(profileOptions)).rejects.toMatchObject({ status: 503 });
    expect(renderWidget()).toContain('profile-load-error');
    expect(renderWidget()).not.toContain('loaded-editor');

    client.setQueryData(profileOptions.queryKey, initial);
    expect(renderWidget()).toContain('loading-skeleton');
    client.setQueryData(sportsOptions.queryKey, []);
    expect(renderWidget()).toContain('loaded-editor');
    const observer = new QueryObserver(client, profileOptions);
    unsubscribe = observer.subscribe(() => {});
    let mutations!: ReturnType<typeof useProfileMutations>;
    const Probe = () => {
      mutations = useProfileMutations();
      return null;
    };
    renderToString(createElement(QueryClientProvider, { client }, createElement(Probe)));
    clients.PATCH.mockResolvedValue({ response: new Response(), data: saved });
    const callsBeforePatch = clients.GET.mock.calls.length;
    await mutations.updateProfile({ eventReminder24hEnabled: false });
    expect(clients.GET.mock.calls.length).toBeGreaterThan(callsBeforePatch);
    expect(observer.getCurrentResult().isRefetchError).toBe(true);
    expect(observer.getCurrentResult().data).toEqual(saved);
    const failedRefresh = renderWidget();
    expect(failedRefresh).toContain('profile-load-error');
    expect(failedRefresh).toContain('loaded-editor');
    expect(failedRefresh).not.toContain('loading-skeleton');

    clients.GET.mockResolvedValue({ response: new Response(), data: saved });
    errorView.retry();
    await client.refetchQueries({ queryKey: profileOptions.queryKey }, { cancelRefetch: false });
    expect(observer.getCurrentResult().isError).toBe(false);
    const retried = renderWidget();
    expect(retried).toContain('loaded-editor');
    expect(retried).not.toContain('profile-load-error');
    expect(observer.getCurrentResult().data?.eventReminder24hEnabled).toBe(false);
  } finally {
    unsubscribe();
    client.clear();
  }
});
