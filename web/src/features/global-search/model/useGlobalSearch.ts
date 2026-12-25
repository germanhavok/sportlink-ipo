'use client';

import { authApiClientNoAuth } from '@/shared/api/client';
import { shouldRetryRequest } from '@/shared/api/errors';
import { getEvents } from '@/shared/api/events/api/getEvents';
import { handleTanstackApiResponse } from '@/shared/api/handleResponse';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

export const GLOBAL_SEARCH_MAX_LENGTH = 60;
export const GLOBAL_SEARCH_MIN_LENGTH = 2;

/** Ищет в независимых публичных источниках после паузы ввода; отменяет запросы при смене текста. */
export const useGlobalSearch = (value: string, isOpen: boolean) => {
  const search = value.trim();
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const isSearchable = search.length >= GLOBAL_SEARCH_MIN_LENGTH;
  const isDebouncing = isSearchable && search !== debouncedSearch;
  const enabled = isOpen && isSearchable && !isDebouncing;
  const commonOptions = { enabled, retry: shouldRetryRequest, staleTime: 60_000 };

  const events = useQuery({
    ...commonOptions,
    queryKey: ['global-search', 'events', search],
    queryFn: ({ signal }) => getEvents({ search, page: 1, limit: 4, sort: 'startsAt', scope: 'upcoming' }, signal),
  });
  const organizations = useQuery({
    ...commonOptions,
    queryKey: ['global-search', 'organizations', search],
    queryFn: async ({ signal }) =>
      handleTanstackApiResponse(
        await authApiClientNoAuth.GET('/api/v1/organizations', {
          params: { query: { search, page: 1, limit: 3 } },
          signal,
        }),
      ),
  });
  const sports = useQuery({
    ...commonOptions,
    queryKey: ['global-search', 'sports', search],
    queryFn: async ({ signal }) =>
      handleTanstackApiResponse(
        await authApiClientNoAuth.GET('/api/v1/sports', { params: { query: { search } }, signal }),
      ),
  });

  return { search, isSearchable, isDebouncing, events, organizations, sports };
};
