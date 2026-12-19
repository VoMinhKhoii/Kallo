'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useMemo } from 'react';
import { useDebouncedValue } from '@/hooks/ui/use-debounced-value';
import type {
  IngredientSearchResponse,
  IngredientSearchResult,
} from '@/lib/domain/logging/manual-logging';

const DEBOUNCE_MS = 300;
const SEARCH_LIMIT = 10;

async function fetchIngredients(q: string): Promise<IngredientSearchResult[]> {
  const params = new URLSearchParams({ limit: String(SEARCH_LIMIT) });
  if (q) params.set('q', q);
  const res = await fetch(`/api/v1/ingredients/search?${params}`);
  if (!res.ok) {
    throw new Error('Không thể tìm nguyên liệu.');
  }
  const data = (await res.json()) as IngredientSearchResponse;
  return data.results;
}

export function useIngredientSearch(query: string, enabled: boolean) {
  const typed = query.trim();
  const locale = useLocale();
  const q = useDebouncedValue(typed, DEBOUNCE_MS);

  const { data, isFetching, isError, isSuccess, refetch } = useQuery({
    queryKey: ['ingredient-search', locale, q],
    queryFn: async () => ({ query: q, results: await fetchIngredients(q) }),
    enabled,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

  const isForEarlierQuery = data !== undefined && data.query !== typed;
  const waiting = typed !== q || isForEarlierQuery;
  const results = useMemo(
    () =>
      locale === 'en'
        ? data?.results.map((row) =>
            row.displayNameEn ? { ...row, preferEnglish: true } : row
          )
        : data?.results,
    [data, locale]
  );
  return {
    data: isForEarlierQuery ? undefined : results,
    shownQuery: typed,
    isFetching: isFetching || waiting,
    isError: !waiting && isError,
    isAnswered: !waiting && isSuccess,
    isForEarlierQuery,
    retry: () => {
      if (waiting) return;
      void refetch({ cancelRefetch: false });
    },
  };
}
