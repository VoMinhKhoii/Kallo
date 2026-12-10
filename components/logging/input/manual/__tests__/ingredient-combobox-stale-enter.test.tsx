import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { IngredientSearchResult } from '@/lib/domain/logging/manual-logging';
import { IngredientCombobox } from '../ingredient-combobox';

const food = (id: string, namePrimary: string): IngredientSearchResult => ({
  id,
  namePrimary,
  nameEn: namePrimary,
  nameAlt: null,
  state: 'cooked',
  similarity: 0.9,
  per100g: { caloriesKcal: 130, proteinG: 2.7, carbohydrateG: 28, fatG: 0.3 },
  displayNameEn: namePrimary,
  stateLabel: null,
});

const rice = food('fct-rice', 'Cơm trắng');
const egg = food('fct-egg', 'Trứng gà');

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Harness({
  onSelect,
}: {
  onSelect: (ingredient: IngredientSearchResult) => void;
}) {
  const [query, setQuery] = useState('');
  return (
    <IngredientCombobox
      rowId="row-1"
      query={query}
      ingredient={null}
      onQueryChange={setQuery}
      onSelect={onSelect}
    />
  );
}

it('Enter waits for the typed search instead of picking from the previous one', async () => {
  let answerEgg: (() => void) | undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const q = new URL(url, 'http://localhost').searchParams.get('q');
      if (q === 'egg') {
        return new Promise<Response>((resolve) => {
          answerEgg = () => resolve(Response.json({ results: [egg] }));
        });
      }
      return Promise.resolve(
        Response.json({ results: q === 'rice' ? [rice] : [] })
      );
    })
  );
  const onSelect = vi.fn();
  const user = userEvent.setup();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <Harness onSelect={onSelect} />
    </QueryClientProvider>
  );

  const input = screen.getByRole('combobox');
  await user.type(input, 'rice');
  await screen.findAllByText('Cơm trắng');

  fireEvent.change(input, { target: { value: 'egg' } });
  await user.keyboard('{Enter}');

  expect(onSelect).not.toHaveBeenCalled();

  await waitFor(() => expect(answerEgg).toBeDefined());
  answerEgg?.();
  await screen.findAllByText('Trứng gà');
  await user.keyboard('{Enter}');

  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect).toHaveBeenCalledWith(egg);
});
