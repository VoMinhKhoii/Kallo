// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ManualSearchPage } from '../manual-search-page';

const row = (id: string) => ({
  id,
  namePrimary: id,
  per100g: { caloriesKcal: 100 },
});

type Answer = 'ok' | 'empty' | 'fail';

function stubSearch() {
  const held = new Map<string, (answer: Answer) => void>();
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const q = new URL(url, 'http://localhost').searchParams.get('q') ?? '';
      calls.push(q);
      return new Promise<Response>((resolve) => {
        held.set(q, (answer) =>
          resolve(
            answer === 'fail'
              ? new Response(null, { status: 500 })
              : Response.json({
                  results: answer === 'ok' ? [row(q || 'recent')] : [],
                })
          )
        );
      });
    })
  );
  return {
    calls,
    answer: async (q: string, answer: Answer) => {
      await waitFor(() => expect(held.has(q)).toBe(true));
      const settle = held.get(q);
      held.delete(q);
      settle?.(answer);
    },
  };
}

function renderPage(initialQuery: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const page = (query: string) => (
    <QueryClientProvider client={client}>
      <ManualSearchPage
        query={query}
        onQuery={vi.fn()}
        autoFocus={false}
        itemFor={() => null}
        onPick={vi.fn()}
        onClose={vi.fn()}
        showDone={false}
      />
    </QueryClientProvider>
  );
  const view = render(page(initialQuery));
  return {
    client,
    type: (query: string) => view.rerender(page(query)),
  };
}

const retryButton = () => screen.getByRole('button', { name: 'retry' });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ManualSearchPage when a search fails', () => {
  it('says the search failed, keeps the query, and retries the same text to success', async () => {
    const search = stubSearch();
    renderPage('rice');

    await search.answer('rice', 'fail');
    expect(await screen.findByText('searchError')).toHaveClass(
      'text-kallo-error'
    );
    expect(screen.queryByText('noResults')).toBeNull();
    expect(screen.getByRole('searchbox')).toHaveValue('rice');

    fireEvent.click(retryButton());
    expect(await screen.findByText('searching')).toBeInTheDocument();
    expect(screen.queryByText('searchError')).toBeNull();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();

    await search.answer('rice', 'ok');
    expect(await screen.findByText('rice')).toBeInTheDocument();
    expect(screen.queryByText('searchError')).toBeNull();
    expect(search.calls).toEqual(['rice', 'rice']);
  });

  it('names recent foods when the blank-query list fails, and retries it', async () => {
    const search = stubSearch();
    renderPage('  ');

    await search.answer('', 'fail');
    expect(await screen.findByText('recentsError')).toBeInTheDocument();
    expect(screen.queryByText('recentsHint')).toBeNull();

    fireEvent.click(retryButton());
    await search.answer('', 'ok');
    expect(await screen.findByText('recent')).toBeInTheDocument();
    expect(screen.queryByText('recentsError')).toBeNull();
  });

  it('keeps the current rows below the recovery when a refresh fails, and holds retry while it runs', async () => {
    const search = stubSearch();
    const { client } = renderPage('rice');
    await search.answer('rice', 'ok');
    expect(await screen.findByText('rice')).toBeInTheDocument();

    void client.refetchQueries({ queryKey: ['ingredient-search'] });
    await search.answer('rice', 'fail');
    expect(await screen.findByText('searchError')).toBeInTheDocument();
    expect(screen.getByText('rice')).toBeInTheDocument();

    fireEvent.click(retryButton());
    await waitFor(() => expect(retryButton()).toBeDisabled());
    expect(retryButton()).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(retryButton());

    await search.answer('rice', 'ok');
    await waitFor(() => expect(screen.queryByText('searchError')).toBeNull());
    expect(screen.getByText('rice')).toBeInTheDocument();
    expect(search.calls).toEqual(['rice', 'rice', 'rice']);
  });

  it('drops the failure and its retry as soon as the text changes', async () => {
    const search = stubSearch();
    const { type } = renderPage('rice');
    await search.answer('rice', 'fail');
    expect(await screen.findByText('searchError')).toBeInTheDocument();

    type('egg');
    expect(screen.queryByText('searchError')).toBeNull();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();
    expect(screen.getByText('searching')).toBeInTheDocument();

    await search.answer('egg', 'empty');
    expect(await screen.findByText('noResults')).toBeInTheDocument();
  });

  it('never shows a late failure from earlier text under the new query', async () => {
    const search = stubSearch();
    const { type } = renderPage('rice');
    await waitFor(() => expect(search.calls).toEqual(['rice']));

    type('egg');
    await waitFor(() => expect(search.calls).toEqual(['rice', 'egg']));
    await search.answer('rice', 'fail');
    expect(screen.queryByText('searchError')).toBeNull();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();

    await search.answer('egg', 'ok');
    expect(await screen.findByText('egg')).toBeInTheDocument();
    expect(screen.queryByText('searchError')).toBeNull();
  });
});
