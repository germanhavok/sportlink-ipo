import { env } from '@/shared/lib/env';
import { queryOptions } from '@tanstack/react-query';

/** Публичный термин из справочника вида спорта. */
export interface ISportTerm {
  id: number;
  sportId: number;
  name: string;
  text: string;
  sortOrder: number;
}

/** Возвращает термины вида спорта в порядке, заданном администратором. */
export const getSportTerms = async (sportId: number): Promise<ISportTerm[]> => {
  const response = await fetch(`${env.NEXT_PUBLIC_BACKEND_BASE_URL}/api/v1/sports/${sportId}/terms`);
  if (!response.ok) throw new Error(`Не удалось загрузить терминологию (${response.status})`);
  const terms: ISportTerm[] = await response.json();
  return terms.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
};

export const getSportTermsQueryOptions = (sportId: number) =>
  queryOptions({
    queryKey: ['sport-terms', sportId],
    queryFn: () => getSportTerms(sportId),
    staleTime: 5 * 60 * 1000,
  });
