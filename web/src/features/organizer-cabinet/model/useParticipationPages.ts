import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { shouldRetryRequest } from '@/shared/api/errors';
import {
  getEventParticipations,
  type IEventParticipationsPage,
  type IParticipationStatus,
} from '@/shared/api/events/api/getEventParticipations';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

const PAGE_LIMIT = 50;

/**
 * Страницы состава по одному статусу с догрузкой «Показать ещё». Ключ начинается с
 * `[GetEventParticipations, eventId]`, поэтому сброс после решения по заявке обновляет и эти списки.
 * `isLoading` — первая загрузка (в том числе ожидание пользователя), без вечного ожидания при выключенном запросе.
 * Перечитывает состав при открытии и каждые 15 секунд, чтобы видеть записи из других сессий.
 */
export const useParticipationPages = (eventId: number, status: IParticipationStatus) => {
  const me = useQuery(getMeQueryOptions());
  const userId = me.data?.id ?? null;
  const query = useInfiniteQuery({
    queryKey: [EQueryEnum.GetEventParticipations, eventId, { status, limit: PAGE_LIMIT, paged: true }, userId],
    queryFn: ({ pageParam, signal }) =>
      getEventParticipations(eventId, { status, page: pageParam, limit: PAGE_LIMIT }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled: userId !== null,
    staleTime: 0,
    refetchInterval: 15_000,
    retry: shouldRetryRequest,
  });

  const items = useMemo(() => {
    const unique = new Map<number, IEventParticipationsPage['items'][number]>();
    for (const page of query.data?.pages ?? []) {
      for (const item of page.items) unique.set(item.id, item);
    }
    return Array.from(unique.values());
  }, [query.data]);
  const total = query.data?.pages.at(-1)?.total ?? 0;

  // Запрос выключен, пока не известен пользователь, и до этого isPending остаётся true: скелетон только пока что-то реально грузится
  const isLoading = query.isPending && (me.isPending || query.isFetching);

  return { query, items, total, isLoading };
};
