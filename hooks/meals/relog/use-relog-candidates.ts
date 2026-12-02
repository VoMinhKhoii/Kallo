'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useDebouncedValue } from '@/hooks/ui/use-debounced-value';
import {
  RELOG_SEARCH_LIMIT,
  type RelogCandidate,
  type RelogCandidatesResponse,
} from '@/lib/domain/logging/relog/relog';
import { fetchRelogCandidates } from '@/lib/domain/meals/meals-client';
import { relogCandidatesKeys } from '@/lib/domain/meals/query-keys';

const DEBOUNCE_MS = 300;

const EMPTY: RelogCandidatesResponse = { dishes: [], meals: [] };

export interface RelogCandidateList extends RelogCandidatesResponse {
  options: RelogCandidate[];
  isLoading: boolean;
  isFetching: boolean;
}

export function useRelogCandidates(
  query: string,
  enabled: boolean
): RelogCandidateList {
  const debounced = useDebouncedValue(query.trim(), DEBOUNCE_MS);

  const { data, isLoading, isFetching } = useQuery<RelogCandidatesResponse>({
    queryKey: relogCandidatesKeys.byQuery(debounced),
    queryFn: () =>
      fetchRelogCandidates({
        q: debounced,
        limit: RELOG_SEARCH_LIMIT,
      }),
    enabled,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  const resolved = data ?? EMPTY;
  const options = useMemo<RelogCandidate[]>(
    () => [...resolved.dishes, ...resolved.meals],
    [resolved.dishes, resolved.meals]
  );

  return {
    dishes: resolved.dishes,
    meals: resolved.meals,
    options,
    isLoading,
    isFetching,
  };
}
