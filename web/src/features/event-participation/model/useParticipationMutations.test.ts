import { eventKeys } from '@/shared/api/myEvents';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { invalidateAfterChange } from './useParticipationMutations';

vi.mock('@/shared/api/client', () => ({ authApiClient: {}, authApiClientNoAuth: {} }));

it('перечитывает оба списка организатора и счётчики после записи, отмены и повторной записи', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const eventId = 485;
  let count = 0;
  const keys = [
    [EQueryEnum.GetPublicEvent, eventId, 'details'],
    [EQueryEnum.GetEventParticipants, eventId],
    [...eventKeys.detail(eventId), 10],
    [EQueryEnum.GetEventParticipations, eventId, { status: 'confirmed', paged: true }, 10],
    [EQueryEnum.GetEventParticipations, eventId, { status: 'pending', paged: true }, 10],
    [EQueryEnum.GetMyParticipations],
  ];
  const readCount = vi.fn(async () => count);
  const observers = keys.map((queryKey) => new QueryObserver(client, { queryKey, queryFn: readCount }));
  const unsubscribe = observers.map((observer) => observer.subscribe(() => {}));
  try {
    await Promise.all(observers.map((observer) => observer.refetch()));
    for (const nextCount of [1, 0, 1]) {
      count = nextCount;
      await invalidateAfterChange(client, eventId);
      for (const key of keys) expect(client.getQueryData(key)).toBe(nextCount);
    }
  } finally {
    unsubscribe.forEach((stop) => stop());
    client.clear();
  }
});
