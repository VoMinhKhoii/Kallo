// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { IngredientCombobox } from '../ingredient-combobox';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));

const row = (id: string): IngredientSearchResult => ({
  id,
  namePrimary: id,
  nameEn: null,
  nameAlt: null,
  state: 'raw',
  similarity: 1,
  per100g: { caloriesKcal: 100, proteinG: 1, carbohydrateG: 1, fatG: 1 },
  displayNameEn: null,
  stateLabel: null,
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

function Harness({
  client,
  initialQuery,
  ingredient,
  onSelect,
  onQueryChange,
}: {
  client: QueryClient;
  initialQuery: string;
  ingredient: IngredientSearchResult | null;
  onSelect: (result: IngredientSearchResult) => void;
  onQueryChange: (text: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  return (
    <QueryClientProvider client={client}>
      <IngredientCombobox
        rowId="row-1"
        query={query}
        ingredient={ingredient}
        onQueryChange={(text) => {
          onQueryChange(text);
          setQuery(text);
        }}
        onSelect={onSelect}
      />
      <button type="button">outside</button>
    </QueryClientProvider>
  );
}

function renderCombobox(
  initialQuery: string,
  ingredient: IngredientSearchResult | null = null
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onSelect = vi.fn();
  const onQueryChange = vi.fn();
  render(
    <Harness
      client={client}
      initialQuery={initialQuery}
      ingredient={ingredient}
      onSelect={onSelect}
      onQueryChange={onQueryChange}
    />
  );
  return {
    client,
    onSelect,
    onQueryChange,
    input: screen.getByRole('combobox'),
  };
}

const retryButton = () => screen.getByRole('button', { name: 'retry' });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('IngredientCombobox when a search fails', () => {
  it('says the search failed in red with Try again below, never no results, and no toast', async () => {
    const search = stubSearch();
    const { input } = renderCombobox('rice');
    input.focus();

    await search.answer('rice', 'fail');
    const message = await screen.findByText('manualLogging.searchError');
    expect(message).toHaveClass('text-kallo-error');
    expect(
      message.compareDocumentPosition(retryButton()) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.queryByText('manualLogging.noResults')).toBeNull();
    expect(screen.queryByText('manualLogging.searching')).toBeNull();
    expect(input).toHaveValue('rice');
    expect(
      within(screen.getByRole('listbox')).queryByRole('button')
    ).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
  });

  it('retries by pointer without the input losing focus, then lets the user pick', async () => {
    const search = stubSearch();
    const { input, onSelect, onQueryChange } = renderCombobox('rice');
    const user = userEvent.setup();
    await user.click(input);
    await search.answer('rice', 'fail');
    await screen.findByText('manualLogging.searchError');

    expect(fireEvent.mouseDown(retryButton())).toBe(false);
    await user.click(retryButton());
    expect(input).toHaveFocus();
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(
      await screen.findByText('manualLogging.searching')
    ).toBeInTheDocument();
    expect(screen.queryByText('manualLogging.searchError')).toBeNull();

    await search.answer('rice', 'ok');
    await user.click(await screen.findByRole('option'));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'rice' })
    );
    expect(onQueryChange).not.toHaveBeenCalled();
    expect(search.calls).toEqual(['rice', 'rice']);
  });

  it('reaches Try again by keyboard, retries with Enter and returns focus to the input', async () => {
    const search = stubSearch();
    const { input } = renderCombobox('rice');
    const user = userEvent.setup();
    await user.click(input);
    await search.answer('rice', 'fail');
    await screen.findByText('manualLogging.searchError');

    await user.tab();
    expect(retryButton()).toHaveFocus();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    await search.answer('rice', 'ok');
    expect(await screen.findByRole('option')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(search.calls).toEqual(['rice', 'rice']);
  });

  it('closes on Escape from Try again with focus back on the input, and on focus leaving', async () => {
    const search = stubSearch();
    const { input } = renderCombobox('rice');
    const user = userEvent.setup();
    await user.click(input);
    await search.answer('rice', 'fail');
    await screen.findByText('manualLogging.searchError');

    await user.tab();
    await user.keyboard('{Escape}');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('listbox')).toBeNull();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await search.answer('rice', 'fail');
    await screen.findByText('manualLogging.searchError');
    await user.tab();
    expect(retryButton()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('names recent foods when the blank-query list fails, and retries it', async () => {
    const search = stubSearch();
    const { input } = renderCombobox('');
    input.focus();

    await search.answer('', 'fail');
    expect(
      await screen.findByText('manualLogging.recentsError')
    ).toBeInTheDocument();
    expect(screen.queryByText('manualLogging.noResults')).toBeNull();

    fireEvent.click(retryButton());
    await search.answer('', 'ok');
    expect(await screen.findByText('manualLogging.recent')).toBeInTheDocument();
    expect(screen.queryByText('manualLogging.recentsError')).toBeNull();
  });

  it('keeps the current results and the picked food when a refresh fails, and holds a second retry', async () => {
    const search = stubSearch();
    const picked = row('rice');
    const { client, input } = renderCombobox('rice ', picked);
    input.focus();
    await search.answer('rice', 'ok');
    expect(await screen.findByRole('option')).toBeInTheDocument();

    void client.refetchQueries({ queryKey: ['ingredient-search'] });
    await search.answer('rice', 'fail');
    expect(
      await screen.findByText('manualLogging.searchError')
    ).toBeInTheDocument();
    expect(screen.getByRole('option')).toBeInTheDocument();
    expect(input).toHaveValue('rice ');

    fireEvent.click(retryButton());
    await waitFor(() => expect(retryButton()).toBeDisabled());
    expect(retryButton()).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(retryButton());

    await search.answer('rice', 'ok');
    await waitFor(() =>
      expect(screen.queryByText('manualLogging.searchError')).toBeNull()
    );
    expect(screen.getByRole('option')).toBeInTheDocument();
    expect(search.calls).toEqual(['rice', 'rice', 'rice']);
  });

  it('drops the failure as soon as the text changes, then says no results only once answered', async () => {
    const search = stubSearch();
    const { input } = renderCombobox('rice');
    const user = userEvent.setup();
    await user.click(input);
    await search.answer('rice', 'fail');
    await screen.findByText('manualLogging.searchError');

    await user.clear(input);
    await user.type(input, 'egg');
    expect(screen.queryByText('manualLogging.searchError')).toBeNull();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();
    expect(screen.getByText('manualLogging.searching')).toBeInTheDocument();

    await search.answer('egg', 'empty');
    expect(
      await screen.findByText('manualLogging.noResults')
    ).toBeInTheDocument();
  });
});
