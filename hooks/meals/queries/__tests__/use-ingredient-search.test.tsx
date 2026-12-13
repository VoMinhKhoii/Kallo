// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useIngredientSearch } from '@/hooks/meals/queries/use-ingredient-search';
import { secondaryName } from '@/lib/domain/logging/manual-display';
import { ingredientName } from '@/lib/domain/logging/manual-logging';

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
    expect(result.current.data).toBeUndefined();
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
    expect(result.current.data).toBeUndefined();

    rerender({ query: '' });

    expect(result.current.data).toEqual([row('recent')]);
    expect(result.current.isForEarlierQuery).toBe(false);
  });
});

describe('useIngredientSearch shownQuery', () => {
  it('puts the curated English name first for an English picker', async () => {
    const cola = {
      ...row('usda_14148_raw'),
      displayNameEn: 'Regular cola',
      displayNameVi: 'Nước ngọt cola',
    };
    vi.stubGlobal('fetch', async () => Response.json({ results: [cola] }));
    const { result } = renderSearch('pepsi');
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    const [food] = result.current.data ?? [];
    expect(ingredientName(food)).toBe('Regular cola');
    expect(secondaryName(food)).toBe('Nước ngọt cola');
  });

  it('hides earlier rows as soon as the user types a new query', async () => {
    const search = stubSearch();
    const { result, rerender } = renderSearch('rice');
    await search.answer('rice');
    await waitFor(() => expect(result.current.shownQuery).toBe('rice'));

    rerender({ query: 'rice bowl' });
    expect(result.current.data).toBeUndefined();
    expect(result.current.shownQuery).toBe('rice bowl');
  });

  it('never shows recents under typed text', async () => {
    const search = stubSearch();
    const { result, rerender } = renderSearch('');
    await search.answer('');
    await waitFor(() => expect(result.current.data).toEqual([row('recent')]));
    expect(result.current.shownQuery).toBe('');

    rerender({ query: 'ức gà hầm' });
    expect(result.current.data).toBeUndefined();
    expect(result.current.shownQuery).toBe('ức gà hầm');
    expect(result.current.isFetching).toBe(true);

    await search.answer('ức gà hầm');
    await waitFor(() =>
      expect(result.current.data).toEqual([row('ức gà hầm')])
    );
    expect(result.current.isForEarlierQuery).toBe(false);
  });
});
