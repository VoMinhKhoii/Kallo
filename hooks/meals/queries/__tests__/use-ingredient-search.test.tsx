// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useIngredientSearch } from '@/hooks/meals/queries/use-ingredient-search';

const row = (id: string) => ({ id, namePrimary: id });

function stubSearch() {
  const held = new Map<string, () => void>();
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const q = new URL(url, 'http://localhost').searchParams.get('q') ?? '';
      return new Promise<Response>((resolve) => {
        held.set(q, () =>
          resolve(Response.json({ results: [row(q || 'recent')] }))
        );
      });
    })
  );
  return {
    answer: async (q: string) => {
      await waitFor(() => expect(held.has(q)).toBe(true));
      held.get(q)?.();
      held.delete(q);
    },
  };
}

function renderSearch(initialQuery: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(({ query }) => useIngredientSearch(query, true), {
    initialProps: { query: initialQuery },
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useIngredientSearch isForEarlierQuery', () => {
  it('is false once the rows belong to the typed text', async () => {
    const search = stubSearch();
    const { result } = renderSearch('rice');

    expect(result.current.isForEarlierQuery).toBe(false);
    await search.answer('rice');
    await waitFor(() => expect(result.current.data).toEqual([row('rice')]));

    expect(result.current.isForEarlierQuery).toBe(false);
  });

  it('is true from the keystroke until the new search answers', async () => {
    const search = stubSearch();
    const { result, rerender } = renderSearch('rice');
    await search.answer('rice');
    await waitFor(() => expect(result.current.data).toEqual([row('rice')]));

    rerender({ query: 'egg' });
    expect(result.current.isForEarlierQuery).toBe(true);

    await waitFor(() => expect(result.current.isFetching).toBe(true));
    expect(result.current.data).toEqual([row('rice')]);
    expect(result.current.isForEarlierQuery).toBe(true);

    await search.answer('egg');
    await waitFor(() => expect(result.current.data).toEqual([row('egg')]));
    expect(result.current.isForEarlierQuery).toBe(false);
  });

  it('is false when the box is cleared back to the list still on screen', async () => {
    const search = stubSearch();
    const { result, rerender } = renderSearch('');
    await search.answer('');
    await waitFor(() => expect(result.current.data).toEqual([row('recent')]));

    rerender({ query: 'rice' });
    await waitFor(() => expect(result.current.isFetching).toBe(true));
    expect(result.current.isForEarlierQuery).toBe(true);

    rerender({ query: '' });

    expect(result.current.data).toEqual([row('recent')]);
    expect(result.current.isForEarlierQuery).toBe(false);
  });
});
