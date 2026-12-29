// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeSSE } from '@/lib/ai/streaming/encoder';
import type { ChatMessage } from '@/lib/core/types/meal';
import { readDraft } from '@/lib/domain/logging/meal-input-draft';
import {
  readStagedDraft,
  writeStagedDraft,
} from '@/lib/domain/logging/relog/draft';
import { FeedArea } from '../feed-area';

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: () => false }),
}));
const mode = vi.hoisted(() => ({ value: 'normal' }));
vi.mock('@/hooks/meals/feed/use-logging-mode', () => ({
  useLoggingMode: () => [mode.value, vi.fn()],
}));
const ensure = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({ gate: { consented: true, ensure } }),
}));
vi.mock('@/hooks/meals/queries/use-logging-day', () => ({
  useLoggingDay: () => ({
    data: { persistedMeals: [], pendingConfirmations: [] },
  }),
}));
vi.mock('@/components/logging/feed/feed-header', () => ({
  FeedHeader: () => null,
}));
vi.mock('@/components/logging/feed/composer/empty-prompt', () => ({
  EmptyPrompt: () => null,
}));
vi.mock('@/components/logging/feed/feed-cards', () => ({
  FeedCards: ({
    unconfirmedMessages: [card],
    onCheatClarify,
  }: {
    unconfirmedMessages: ChatMessage[];
    onCheatClarify: (card: ChatMessage, answer: string) => void;
  }) => (
    <div data-testid="cards">
      {card?.cheatSpec?.clarifyingQuestion && (
        <button type="button" onClick={() => onCheatClarify(card, 'Lẩu')}>
          Lẩu
        </button>
      )}
    </div>
  ),
}));

const day = '2026-05-04';
const otherDay = '2026-05-05';
const text = '  Phở bò và cơm  ';
const pick = {
  stageId: 'pick-1',
  ref: { kind: 'meal' as const, sourceMealId: 'meal-1' },
  label: 'Phở bò',
  partCount: 1,
  summary: {
    totalGrams: 300,
    caloriesKcal: 320,
    proteinG: 20,
    carbohydrateG: 40,
    fatG: 8,
  },
};

const fetchAnalysis = vi.fn(
  (_url: string, { signal }: RequestInit) =>
    new Promise<Response>((_, reject) => {
      signal?.addEventListener('abort', () =>
        reject(new DOMException('Aborted', 'AbortError'))
      );
    })
);

beforeEach(() => {
  mode.value = 'normal';
  localStorage.clear();
  fetchAnalysis.mockClear();
  vi.stubGlobal('fetch', fetchAnalysis);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function mountFeed(mixed = false) {
  if (mixed) writeStagedDraft([pick], 'A');
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const feed = (selectedDate = day, initialMeal?: string, userId = 'A') => (
    <QueryClientProvider client={client}>
      <FeedArea
        key={userId}
        profile={{
          userId,
          goal: 'maintaining',
          aggression: 0,
          calorieTarget: 2000,
          proteinTargetG: 150,
          carbsTargetG: 250,
          fatTargetG: 65,
        }}
        selectedDate={selectedDate}
        today="2026-05-06"
        initialMeal={initialMeal}
        onSelectDate={vi.fn()}
      />
    </QueryClientProvider>
  );
  const view = render(feed());
  screen.getByTestId('meal-card-scroll').scrollTo = vi.fn();
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: text } });
  return {
    input,
    show: (...args: Parameters<typeof feed>) => view.rerender(feed(...args)),
    unmount: view.unmount,
  };
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'submit' }));
  });
}

async function start(mixed = false) {
  const view = mountFeed(mixed);
  await submit();
  expect(fetchAnalysis).toHaveBeenCalledOnce();
  expect(view.input).toHaveValue('');
  expect(screen.getByTestId('cards')).toBeInTheDocument();
  return {
    ...view,
    cancel: async () => {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'stopAnalyzing' }));
      });
      expect(fetchAnalysis.mock.lastCall?.[1].signal?.aborted).toBe(true);
      expect(screen.queryByTestId('cards')).not.toBeInTheDocument();
    },
  };
}

it('restores a cheat submission even when normal-mode picks were hidden', async () => {
  const { input, show } = mountFeed(true);
  mode.value = 'cheat';
  show(day);
  await submit();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'stopAnalyzing' }));
  });
  expect(input).toHaveValue(text);
  mode.value = 'normal';
  show(day);
  expect(readStagedDraft('A', day)).toHaveLength(1);
});

describe.each([false, true])(
  'explicit Cancel with mixed picks = %s',
  (mixed) => {
    it('returns the untrimmed sentence and its picks to the composer for retry', async () => {
      const { input, cancel } = await start(mixed);
      await cancel();
      expect(input).toHaveValue(text);
      expect(readDraft('A', day)).toBe(text);
      expect(readStagedDraft('A', day).map((entry) => entry.ref)).toEqual(
        mixed ? [pick.ref] : []
      );
      expect(screen.getByRole('button', { name: 'submit' })).toBeEnabled();
      await submit();
      expect(fetchAnalysis).toHaveBeenCalledTimes(2);
      const retry = JSON.parse(String(fetchAnalysis.mock.calls[1][1].body));
      expect(retry.message).toBe(mixed ? 'và cơm' : text.trim());
      expect(retry.refs).toEqual(mixed ? [pick.ref] : undefined);
      expect(retry.loggedDate).toBe(day);
    });

    it('keeps a newer prefill intact', async () => {
      const { input, show, cancel } = await start(mixed);
      show(day, 'Bún chả');
      await cancel();
      expect(input).toHaveValue('Bún chả');
      expect(readStagedDraft('A', day)).toEqual([]);
    });

    it('restores only when the original day is visible', async () => {
      const { input, show, cancel } = await start(mixed);
      show(otherDay);
      await cancel();
      expect(input).toHaveValue('');
      expect(readDraft('A', otherDay)).toBe('');
      expect(readStagedDraft('A', otherDay)).toEqual([]);
      show(day);
      expect(input).toHaveValue(text);
      expect(readStagedDraft('A', day)).toHaveLength(mixed ? 1 : 0);
      show(otherDay);
      expect(input).toHaveValue('');
      expect(readStagedDraft('A', otherDay)).toEqual([]);
      fireEvent.change(input, { target: { value: 'Bún chả' } });
      await submit();
      expect(fetchAnalysis).toHaveBeenCalledTimes(2);
      show(day);
      expect(input).toHaveValue(text);
      expect(readStagedDraft('A', day)).toHaveLength(mixed ? 1 : 0);
      await cancel();
      fireEvent.change(input, { target: { value: 'Trà đá' } });
      show(otherDay);
      expect(input).toHaveValue('Bún chả');
      show(day);
      expect(input).toHaveValue('Trà đá');
      expect(readStagedDraft('A', day)).toEqual([]);
    });
  }
);

it.each(['cancel', 'paywall', 'newer draft'])(
  'keeps the meal after a Cheat clarification ends with %s',
  async (end) => {
    fetchAnalysis.mockResolvedValueOnce(
      new Response(
        encodeSSE({
          type: 'cheat_estimate',
          spec: {
            sliders: [],
            mealSlot: null,
            confidence: 'low',
            clarifyingQuestion: { prompt: 'Which meal?' },
          },
        })
      )
    );
    const { input } = mountFeed();
    await submit();
    if (end === 'paywall')
      fetchAnalysis.mockResolvedValueOnce(Response.json({}, { status: 402 }));
    if (end === 'newer draft')
      fireEvent.change(input, { target: { value: 'Bún chả' } });
    await act(async () => {
      fireEvent.click(screen.getByText('Lẩu'));
    });
    if (end !== 'paywall')
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'stopAnalyzing' }));
      });
    expect(screen.queryByTestId('cards')).toBeNull();
    expect(input).toHaveValue(end === 'newer draft' ? 'Bún chả' : text);
  }
);

it.each([false, true])(
  'does not carry an interrupted meal into another account (mixed = %s)',
  async (mixed) => {
    const { show } = await start(mixed);
    await act(async () => show(day, undefined, 'B'));
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(readDraft('A', day)).toBe('');
    expect(readDraft('B', day)).toBe('');
    expect(readStagedDraft('B', day)).toEqual([]);
  }
);

it('returns a declined meal without starting an analysis', async () => {
  ensure.mockResolvedValueOnce(false);
  const { input } = mountFeed();
  await submit();
  expect(fetchAnalysis).not.toHaveBeenCalled();
  expect(screen.queryByTestId('cards')).not.toBeInTheDocument();
  expect(input).toHaveValue(text);
});

it('leaves ordinary errors with the card and keeps the composer empty', async () => {
  fetchAnalysis.mockRejectedValueOnce(new Error('offline'));
  const { input } = mountFeed();
  await submit();
  expect(screen.getByTestId('cards')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'stopAnalyzing' })).toBeNull();
  expect(input).toHaveValue('');
});

it('preserves the rejected draft through paywall navigation', async () => {
  fetchAnalysis.mockResolvedValueOnce(Response.json({}, { status: 402 }));
  const { input, unmount } = mountFeed(true);
  await submit();
  expect(screen.queryByTestId('cards')).not.toBeInTheDocument();
  expect(input).toHaveValue(text);
  unmount();
  expect(readDraft('A', day)).toBe(text);
  expect(readStagedDraft('A', day)).toHaveLength(1);
});

it('keeps a rejected meal on its original day if the paywall opens on another day', async () => {
  const request = Promise.withResolvers<Response>();
  fetchAnalysis.mockReturnValueOnce(request.promise);
  const { input, show, unmount } = await start(true);
  show(otherDay);
  fireEvent.change(input, { target: { value: 'Bún chả' } });
  await act(async () => {
    request.resolve(Response.json({}, { status: 402 }));
    await request.promise;
  });
  expect(input).toHaveValue('Bún chả');
  unmount();
  expect(readDraft('A', day)).toBe(text);
  expect(readStagedDraft('A', day).map((entry) => entry.ref)).toEqual([
    pick.ref,
  ]);
  expect(readDraft('A', otherDay)).toBe('Bún chả');
  expect(readStagedDraft('A', otherDay)).toEqual([]);
});
