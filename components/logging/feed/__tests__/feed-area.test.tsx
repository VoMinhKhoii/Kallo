// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { forwardRef, useImperativeHandle } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NUTRITION_KEYS } from '@/lib/ai/types/nutrition-values';
import { ApiError } from '@/lib/core/errors/client';
import { FeedArea } from '../feed-area';

// The feed's actions ask the app-wide premium provider, which this test does
// not mount. Unlocked — the gate itself is tested elsewhere.
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: () => false,
    requirePremium: () => true,
    openPaywall: vi.fn(),
  }),
}));

// Same for the app-wide AI-consent provider: consent on record, so no ask.
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({
    consented: true,
    gate: { ensure: async () => true, onRequired: vi.fn() },
    setConsent: vi.fn(),
  }),
}));

vi.mock('@/components/logging/feed/macro-summary', () => ({
  MacroSummary: ({
    totals,
    incomplete,
  }: {
    totals: { calories: number; protein: number };
    incomplete: { calories: boolean; protein: boolean };
  }) => (
    <div
      data-testid="macro-summary"
      data-calories={totals.calories}
      data-calories-incomplete={incomplete.calories}
      data-protein={totals.protein}
      data-protein-incomplete={incomplete.protein}
    />
  ),
}));

vi.mock('@/components/logging/feed/persisted/persisted-meal-card', () => ({
  PersistedMealCard: ({ meal }: { meal: { id: string } }) => (
    <div data-testid="persisted-meal-card">{meal.id}</div>
  ),
}));

vi.mock('@/components/logging/feed/meal-entry/meal-entry', () => ({
  MealEntry: ({
    message,
    onConfirm,
  }: {
    message: { userInput?: string; analysisId?: string };
    onConfirm?: (edits: unknown[]) => void;
  }) => (
    <div data-testid="meal-entry">
      {message.userInput}
      <button type="button" onClick={() => onConfirm?.([])}>
        confirm
      </button>
    </div>
  ),
}));

vi.mock('@/components/logging/feed/streaming/streaming-meal-entry', () => ({
  StreamingMealEntry: () => <div data-testid="streaming-meal-entry" />,
}));

vi.mock('@/components/logging/input/composer/meal-input', () => ({
  MealInput: forwardRef(function MockMealInput(_props, ref) {
    useImperativeHandle(ref, () => ({
      getText: () => '',
      getManualLogging: () => ({ loggingMode: 'normal' }),
      clear: vi.fn(),
      focus: vi.fn(),
      setText: vi.fn(),
      selectMode: mockSelectMode,
    }));

    return <div data-testid="meal-input" />;
  }),
}));

const {
  mockAddAnswer,
  mockInvalidateQueries,
  mockMarkDayComplete,
  mockMutate,
  mockSelectMode,
  mockUseLoggingDay,
  mockUseStreamAnalysis,
  mockUseStreamingTerminalEffects,
} = vi.hoisted(() => ({
  mockAddAnswer: { current: () => {} },
  mockInvalidateQueries: vi.fn(),
  mockMarkDayComplete: vi.fn(),
  mockMutate: vi.fn(),
  mockSelectMode: vi.fn(),
  mockUseLoggingDay: vi.fn(),
  mockUseStreamAnalysis: vi.fn(),
  mockUseStreamingTerminalEffects: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
  // The empty-day prompt reads the signed-in profile to greet by name; with no
  // provider in this tree the query just never resolves, which is the same
  // thing a cold load does and lands the name-less phrasing.
  useQuery: () => ({ data: undefined, isPending: true }),
}));

vi.mock('@/hooks/meals/queries/use-logging-day', () => ({
  useLoggingDay: mockUseLoggingDay,
}));

vi.mock('@/hooks/meals/feed/use-feed-submit', () => ({
  useFeedSubmit: () => ({ handleSubmit: vi.fn() }),
}));

vi.mock('@/hooks/meals/mutations/use-confirm-meal', () => ({
  useConfirmMeal: () => ({ mutate: mockMutate, isPending: false }),
}));

vi.mock('@/hooks/meals/mutations/use-mark-day-complete', () => ({
  useMarkDayComplete: () => ({ mutate: mockMarkDayComplete, isPending: false }),
}));

vi.mock('@/hooks/meals/mutations/use-update-meal', () => ({
  useUpdateMeal: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/meals/mutations/use-save-manual-meal', () => ({
  useSaveManualMeal: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/meals/mutations/use-duplicate-meal', () => ({
  useDuplicateMeal: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/meals/queries/use-recent-cheat-occasions', () => ({
  useRecentCheatOccasions: () => ({ data: [] }),
}));

// Mocked at the hook level like the other composer hooks above, so this file
// keeps testing FeedArea's own behaviour rather than the relog picker's.
vi.mock('@/hooks/meals/relog/use-relog-composer', () => ({
  useRelogComposer: () => ({
    relogPicker: {
      isOpen: false,
      query: '',
      highlighted: 0,
      setHighlighted: vi.fn(),
      setOptions: vi.fn(),
      syncFromTextarea: vi.fn(),
      handleKeyDown: () => false,
      select: vi.fn(),
      close: vi.fn(),
    },
    relogCandidates: {
      dishes: [],
      meals: [],
      options: [],
      isLoading: false,
      isFetching: false,
    },
    relogStaged: {
      entries: [],
      totals: {
        caloriesKcal: null,
        proteinG: null,
        carbohydrateG: null,
        fatG: null,
      },
      add: vi.fn(),
      remove: vi.fn(),
      clear: vi.fn(),
      isFull: false,
    },
    handleNormalSubmit: vi.fn(),
    hasStagedRelog: false,
  }),
}));

vi.mock('@/lib/actions/meals/cheat/occasions', () => ({
  stageCheatRepeatAction: vi.fn(),
}));

vi.mock('@/hooks/meals/analysis/use-stream-analysis', () => ({
  useStreamAnalysis: mockUseStreamAnalysis,
}));

vi.mock('@/hooks/meals/analysis/use-streaming-terminal-effects', () => ({
  useStreamingTerminalEffects: mockUseStreamingTerminalEffects,
}));

vi.mock('@/hooks/ui/use-submit-guard', () => ({
  useSubmitGuard: () => ({ guard: (fn: () => Promise<void>) => fn() }),
}));

const profile = {
  userId: 'user-123',
  goal: 'maintaining' as const,
  aggression: 0,
  calorieTarget: 2000,
  proteinTargetG: 150,
  carbsTargetG: 250,
  fatTargetG: 65,
};

const TODAY = '2026-05-31';

// A persisted meal with the four primary macros set (so no daily total is
// incomplete) and a given calorie total; `overrides` blanks individual values.
function makeMeal(
  calories: number,
  id = 'meal-1',
  overrides: Record<string, number | null> = {}
) {
  const base = Object.fromEntries(NUTRITION_KEYS.map((key) => [key, null]));
  return {
    id,
    loggedAt: '2026-05-04T08:00:00.000Z',
    nutrition: {
      ...base,
      caloriesKcal: calories,
      proteinG: 20,
      carbohydrateG: 40,
      fatG: 10,
      ...overrides,
    },
  };
}

function dayWithMeals(meals: ReturnType<typeof makeMeal>[]) {
  mockUseLoggingDay.mockReturnValue({
    data: { persistedMeals: meals, pendingConfirmations: [] },
    isError: false,
    isFetching: false,
    isLoading: false,
    refetch: vi.fn(),
  });
}

describe('FeedArea', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseLoggingDay.mockReturnValue({
      data: {
        persistedMeals: [],
        pendingConfirmations: [],
      },
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });
    mockUseStreamAnalysis.mockReturnValue({
      status: 'idle',
      items: [],
      completedItems: [],
      result: null,
      analysisId: null,
      error: null,
      isAnalyzing: false,
      analyze: vi.fn(),
      cancel: vi.fn(),
      reset: vi.fn(),
      getRequest: () => null,
    });
  });

  it('keeps macro summary and input outside the meal-card scroll region', () => {
    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    const macroRegion = screen.getByTestId('macro-summary-region');
    const scrollRegion = screen.getByTestId('meal-card-scroll');
    const input = screen.getByTestId('meal-input');

    expect(
      within(macroRegion).getByTestId('macro-summary')
    ).toBeInTheDocument();
    // On an empty day the input bar IS the centered empty state — no prompt.
    expect(within(scrollRegion).queryByTestId('macro-summary')).toBeNull();
    expect(within(scrollRegion).queryByTestId('meal-input')).toBeNull();
    expect(input).toBeInTheDocument();
  });

  it('feeds saved meal calories into the macro summary ring', () => {
    // The calorie ring reads its total from loggingDay.persistedMeals. The
    // first-meal regression left this at 0 after a save because the cache was
    // clobbered back to empty; assert the wiring sums the persisted meals so the
    // ring reflects the day once the confirmed meal is in the cache.
    dayWithMeals([makeMeal(450), makeMeal(300, 'meal-2')]);

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    expect(screen.getByTestId('macro-summary')).toHaveAttribute(
      'data-calories',
      '750'
    );
  });

  it('keeps the summary when a meal has an unknown macro, as a floor', () => {
    // One label that never listed protein used to replace the whole summary
    // with a note. The known values still add up; only protein is a floor.
    dayWithMeals([
      makeMeal(450),
      makeMeal(119, 'meal-2', { proteinG: null, fatG: null }),
    ]);

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    const summary = screen.getByTestId('macro-summary');
    expect(summary).toHaveAttribute('data-calories', '569');
    expect(summary).toHaveAttribute('data-calories-incomplete', 'false');
    expect(summary).toHaveAttribute('data-protein', '20');
    expect(summary).toHaveAttribute('data-protein-incomplete', 'true');
  });

  it('renders server-backed pending confirmations in the card scroller', () => {
    mockUseLoggingDay.mockReturnValue({
      data: {
        persistedMeals: [],
        pendingConfirmations: [
          {
            id: 'pending-1',
            rawInput: 'Phở bò',
            loggedAt: '2026-05-04T05:30:00.000Z',
            parsedMeal: {
              mealName: 'Phở bò',
              items: [],
              totalMacros: {
                calories: 300,
                protein: 20,
                carbs: 40,
                fat: 8,
              },
            },
          },
        ],
      },
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    const scrollRegion = screen.getByTestId('meal-card-scroll');
    expect(within(scrollRegion).getByTestId('meal-entry')).toHaveTextContent(
      'Phở bò'
    );
    expect(within(scrollRegion).queryByTestId('empty-state')).toBeNull();
  });

  it('fires the confirm mutation for a server-loaded pending meal', () => {
    // Regression: pending cards from the server live in the query data, not the
    // local `messages` array. Confirming one must still dispatch the save —
    // previously the handler looked it up in `messages`, found nothing, and
    // silently returned (UI showed "saved" but nothing persisted).
    mockUseLoggingDay.mockReturnValue({
      data: {
        persistedMeals: [],
        pendingConfirmations: [
          {
            id: 'pending-1',
            rawInput: 'Phở bò',
            loggedAt: '2026-05-04T05:30:00.000Z',
            parsedMeal: {
              mealName: 'Phở bò',
              items: [],
              totalMacros: { calories: 300, protein: 20, carbs: 40, fat: 8 },
            },
          },
        ],
      },
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0][0]).toMatchObject({
      analysisId: 'pending-1',
    });
  });

  it('shows a day loading skeleton instead of stale or empty card content', () => {
    mockUseLoggingDay.mockReturnValue({
      data: undefined,
      isError: false,
      isFetching: false,
      isLoading: true,
      refetch: vi.fn(),
    });

    render(
      <FeedArea
        selectedDate="2026-05-05"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    const scrollRegion = screen.getByTestId('meal-card-scroll');
    expect(
      within(scrollRegion).getByTestId('logging-day-skeleton')
    ).toBeInTheDocument();
    expect(within(scrollRegion).queryByTestId('empty-state')).toBeNull();
    expect(
      within(scrollRegion).queryByTestId('persisted-meal-card')
    ).toBeNull();
  });

  it('shows a retryable error state instead of an empty state when day loading fails', async () => {
    const refetch = vi.fn();

    mockUseLoggingDay.mockReturnValue({
      data: undefined,
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch,
    });

    render(
      <FeedArea
        selectedDate="2026-05-05"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    const scrollRegion = screen.getByTestId('meal-card-scroll');
    expect(within(scrollRegion).getByRole('alert')).toHaveTextContent(
      'loadErrorTitle'
    );
    expect(within(scrollRegion).queryByTestId('empty-state')).toBeNull();

    await screen.getByRole('button', { name: /retryDay/i }).click();
    expect(refetch).toHaveBeenCalled();
  });

  it('disables day retry while refetching after an error', () => {
    mockUseLoggingDay.mockReturnValue({
      data: undefined,
      isError: true,
      isFetching: true,
      isLoading: false,
      refetch: vi.fn(),
    });

    render(
      <FeedArea
        selectedDate="2026-05-05"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    const retryButton = screen.getByRole('button', { name: /retryDay/i });
    expect(retryButton).toBeDisabled();
    expect(retryButton).toHaveAttribute('aria-busy', 'true');
  });

  describe('a failed refresh of a day that has meals on screen', () => {
    function refreshFailed(error: unknown = new Error('offline')) {
      const refetch = vi.fn();
      mockUseLoggingDay.mockReturnValue({
        data: { persistedMeals: [makeMeal(400)], pendingConfirmations: [] },
        error,
        errorUpdateCount: 1,
        isError: true,
        isFetching: false,
        isLoading: false,
        refetch,
      });
      return refetch;
    }

    const renderPastDay = () =>
      render(
        <FeedArea
          selectedDate="2026-05-04"
          today={TODAY}
          profile={profile}
          onSelectDate={vi.fn()}
        />
      );

    it('keeps the cards and the totals with no warning, retry or illustration', () => {
      refreshFailed();
      renderPastDay();

      expect(screen.getByTestId('persisted-meal-card')).toBeInTheDocument();
      expect(screen.getByTestId('macro-summary')).toHaveAttribute(
        'data-calories',
        '400'
      );
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText('refreshError')).toBeNull();
      expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
      expect(screen.queryByText('loadErrorTitle')).toBeNull();
    });

    it('keeps the same cards when a later refresh succeeds', () => {
      refreshFailed();
      const view = renderPastDay();
      const card = screen.getByTestId('persisted-meal-card');

      dayWithMeals([makeMeal(400)]);
      view.rerender(
        <FeedArea
          selectedDate="2026-05-04"
          today={TODAY}
          profile={profile}
          onSelectDate={vi.fn()}
        />
      );

      expect(screen.getByTestId('persisted-meal-card')).toBe(card);
      expect(screen.getByTestId('macro-summary')).toBeInTheDocument();
    });

    it.each([401, 403])(
      'drops the kept day when access is lost (%i)',
      (status) => {
        refreshFailed(new ApiError('FORBIDDEN', status, false));
        renderPastDay();

        expect(screen.queryByTestId('persisted-meal-card')).toBeNull();
        expect(screen.queryByTestId('macro-summary')).toBeNull();
        expect(screen.getByRole('alert')).toHaveTextContent('loadErrorTitle');
      }
    );
  });

  describe('a day that never loaded with a staged answer on screen', () => {
    function renderWithAnswer(overrides: Record<string, unknown> = {}) {
      const refetch = vi.fn();
      const day = (state: Record<string, unknown>) =>
        mockUseLoggingDay.mockReturnValue({
          data: undefined,
          error: new Error('offline'),
          errorUpdateCount: 1,
          isError: true,
          isFetching: false,
          isLoading: false,
          refetch,
          ...state,
        });
      day(overrides);
      mockUseStreamingTerminalEffects.mockImplementation(
        ({ setMessages }: { setMessages: (next: unknown) => void }) => {
          mockAddAnswer.current = () =>
            setMessages([
              {
                id: 'answer',
                role: 'assistant',
                content: '',
                userInput: 'phở bò',
                loggedDate: '2026-05-05',
                timestamp: new Date('2026-05-05T08:00:00.000Z'),
                analysisId: 'analysis-1',
                parsedMeal: {
                  mealName: 'phở bò',
                  items: [],
                  totalMacros: { calories: 0, protein: 0, carbs: 0, fat: 0 },
                },
              },
            ]);
        }
      );
      render(
        <FeedArea
          selectedDate="2026-05-05"
          today={TODAY}
          profile={profile}
          onSelectDate={vi.fn()}
        />
      );
      act(() => mockAddAnswer.current());
      return refetch;
    }

    it('keeps the card under one compact retry for the day', () => {
      const refetch = renderWithAnswer();
      const scrollRegion = screen.getByTestId('meal-card-scroll');

      expect(screen.getByTestId('meal-entry')).toHaveTextContent('phở bò');
      expect(screen.queryByText('loadErrorTitle')).toBeNull();
      expect(screen.queryByTestId('macro-summary')).toBeNull();
      expect(within(scrollRegion).getByRole('status')).toHaveTextContent(
        'loadError'
      );

      fireEvent.click(screen.getByRole('button', { name: 'retry' }));
      expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    });

    it('spins the compact retry while the day reloads', () => {
      renderWithAnswer({ isFetching: true });

      expect(screen.getByTestId('meal-entry')).toBeInTheDocument();
      expect(
        screen
          .getAllByRole('button')
          .filter((button) => button.getAttribute('aria-busy') === 'true')
      ).toHaveLength(1);
    });
  });

  it('shows a paused first load as a failure, never zeros or an empty day', () => {
    mockUseLoggingDay.mockReturnValue({
      data: undefined,
      error: null,
      errorUpdateCount: 0,
      isError: false,
      isFetching: false,
      isLoading: false,
      isPaused: true,
      refetch: vi.fn(),
    });

    render(
      <FeedArea
        selectedDate="2026-05-05"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('loadErrorTitle');
    expect(screen.queryByTestId('macro-summary')).toBeNull();
    expect(screen.queryByTestId('logging-day-skeleton')).toBeNull();
    expect(screen.getByRole('button', { name: /retryDay/i })).toBeEnabled();
  });

  it('keeps the illustrated day error busy while a first-load retry runs', () => {
    mockUseLoggingDay.mockReturnValue({
      data: undefined,
      error: null,
      errorUpdateCount: 1,
      isError: false,
      isFetching: true,
      isLoading: true,
      refetch: vi.fn(),
    });

    render(
      <FeedArea
        selectedDate="2026-05-05"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    expect(screen.queryByTestId('logging-day-skeleton')).toBeNull();
    expect(screen.queryByTestId('macro-summary')).toBeNull();
    const retryButton = screen.getByRole('button', { name: /retryDay/i });
    expect(retryButton).toBeDisabled();
    expect(retryButton).toHaveAttribute('aria-busy', 'true');
  });

  it('retries a failed day without cancelling a fetch already running', () => {
    const refetch = vi.fn();
    mockUseLoggingDay.mockReturnValue({
      data: undefined,
      error: new Error('offline'),
      errorUpdateCount: 1,
      isError: true,
      isFetching: false,
      isLoading: false,
      refetch,
    });

    render(
      <FeedArea
        selectedDate="2026-05-05"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /retryDay/i }));
    expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false });
  });

  it('shows the in-context partial-day notice on a past under-logged day', () => {
    dayWithMeals([makeMeal(400)]); // 400 < 85% of the 2000 target

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    // The notice (role="status") shows; it has no "open" action — that belongs
    // to the proactive yesterday prompt, which does not render on a past day.
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'open' })).toBeNull();
  });

  it('marks the day complete from the notice, once the dialog is accepted', async () => {
    const user = userEvent.setup();
    dayWithMeals([makeMeal(400)]);

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /markComplete/ }));
    expect(mockMarkDayComplete).not.toHaveBeenCalled();

    await user.click(
      await screen.findByRole('button', { name: 'confirmAccept' })
    );

    await waitFor(() => expect(mockMarkDayComplete).toHaveBeenCalledTimes(1));
  });

  it('does not show the in-context notice on a past day at/above target', () => {
    dayWithMeals([makeMeal(1800)]);

    render(
      <FeedArea
        selectedDate="2026-05-04"
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the yesterday prompt on today and hides it after dismiss', () => {
    dayWithMeals([makeMeal(400)]);

    render(
      <FeedArea
        selectedDate={TODAY}
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: 'open' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'dismiss' }));

    expect(screen.queryByRole('button', { name: 'open' })).toBeNull();
  });

  it('marks the day stale without a racing refetch when analysis completes', () => {
    render(
      <FeedArea
        selectedDate={TODAY}
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    // Invoke the onAnalysisComplete callback the feed wires into the streaming
    // terminal effects. It must NOT trigger a background refetch (refetchType:
    // 'none') — that pre-save refetch could otherwise clobber a just-confirmed
    // meal and strand the calorie ring on the stale value.
    const config = mockUseStreamingTerminalEffects.mock.calls.at(-1)?.[0];
    expect(config?.onAnalysisComplete).toBeTypeOf('function');
    config.onAnalysisComplete();

    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ['logging-day', profile.userId, TODAY],
      refetchType: 'none',
    });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ['meal-dates'],
    });
  });

  describe('when the AI daily limit is reached', () => {
    function hitDailyLimit() {
      render(
        <FeedArea
          selectedDate={TODAY}
          today={TODAY}
          profile={profile}
          onSelectDate={vi.fn()}
        />
      );
      const config = mockUseStreamingTerminalEffects.mock.calls.at(-1)?.[0];
      act(() => {
        config.onFailed('msg-1', { retryable: false, dailyLimit: true });
      });
    }

    it('shows one dialog on an otherwise empty day', () => {
      hitDailyLimit();

      expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
      expect(
        screen.getByRole('alertdialog', {
          name: 'failedAttempt.dailyLimit.title',
        })
      ).toBeInTheDocument();
      expect(screen.queryByTestId('meal-entry')).not.toBeInTheDocument();
    });

    it('Keep note closes the dialog without switching to manual', async () => {
      hitDailyLimit();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'failedAttempt.dailyLimit.keepNote',
        })
      );

      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      );
      expect(mockSelectMode).not.toHaveBeenCalled();
      expect(screen.getByTestId('meal-input')).toBeInTheDocument();
    });

    it('Enter manually switches the composer to manual in one tap', async () => {
      hitDailyLimit();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'failedAttempt.dailyLimit.enterManually',
        })
      );

      expect(mockSelectMode).toHaveBeenCalledTimes(1);
      expect(mockSelectMode).toHaveBeenCalledWith('manual');
      await waitFor(() =>
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      );
    });
  });

  describe('switching to a day that is not loaded', () => {
    const feedOn = (selectedDate: string) => (
      <FeedArea
        selectedDate={selectedDate}
        today={TODAY}
        profile={profile}
        onSelectDate={vi.fn()}
      />
    );

    it('keeps the day on screen for 0.4 s, untappable, then its placeholder', () => {
      vi.useFakeTimers();
      try {
        const { rerender } = render(feedOn('2026-05-04'));
        const summary = screen.getByTestId('macro-summary');
        mockUseLoggingDay.mockReturnValue({
          data: undefined,
          isError: false,
          isFetching: true,
          isLoading: true,
          refetch: vi.fn(),
        });
        rerender(feedOn('2026-05-03'));
        act(() => vi.advanceTimersByTime(390));
        expect(summary).toBeInTheDocument();
        expect(screen.queryByTestId('logging-day-skeleton')).toBeNull();
        expect(screen.getByTestId('meal-card-scroll')).toHaveAttribute('inert');

        act(() => vi.advanceTimersByTime(20));
        expect(screen.getByTestId('logging-day-skeleton')).toBeInTheDocument();
        expect(screen.queryByTestId('macro-summary')).toBeNull();
        expect(screen.getByTestId('meal-card-scroll')).not.toHaveAttribute(
          'inert'
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps a placeholder that has shown, even when the day turns out empty', () => {
      vi.useFakeTimers();
      try {
        const day = (isLoading: boolean) =>
          mockUseLoggingDay.mockReturnValue({
            data: isLoading
              ? undefined
              : { persistedMeals: [], pendingConfirmations: [] },
            isError: false,
            isFetching: isLoading,
            isLoading,
            refetch: vi.fn(),
          });
        day(true);
        const { rerender } = render(feedOn('2026-05-03'));
        act(() => vi.advanceTimersByTime(400));
        act(() => vi.advanceTimersByTime(50));
        day(false);
        rerender(feedOn('2026-05-03'));
        expect(screen.getByTestId('logging-day-skeleton')).toBeInTheDocument();
        expect(screen.queryByRole('paragraph')).toBeNull();

        act(() => vi.advanceTimersByTime(360));
        expect(screen.queryByTestId('logging-day-skeleton')).toBeNull();
        expect(screen.getByRole('paragraph')).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('the first paint, before the day query answers', () => {
    /** The day query still in flight — the state the first paint has to survive. */
    function dayIsLoading() {
      mockUseLoggingDay.mockReturnValue({
        data: undefined,
        isError: false,
        isFetching: true,
        isLoading: true,
        refetch: vi.fn(),
      });
    }

    function renderFeed(initiallyHasEntries?: boolean) {
      return render(
        <FeedArea
          selectedDate="2026-05-04"
          today={TODAY}
          profile={profile}
          onSelectDate={vi.fn()}
          initiallyHasEntries={initiallyHasEntries}
        />
      );
    }

    it('opens on the empty layout when the server says the day is empty', () => {
      dayIsLoading();
      renderFeed(false);

      // The composer belongs in the middle of an empty day, and the empty-day
      // question above it is the tell that it is there. Without the server's
      // answer the client assumed the day had meals, docked the composer, and
      // then slid it up the screen once the query landed.
      expect(screen.getByRole('paragraph')).toBeInTheDocument();
      // And no ghost cards for a day we have already been told holds nothing.
      expect(
        screen.queryByTestId('logging-day-skeleton')
      ).not.toBeInTheDocument();
    });

    it('opens on the populated layout when the server says the day has meals', () => {
      dayIsLoading();
      renderFeed(true);

      expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
      expect(screen.getByTestId('logging-day-skeleton')).toBeInTheDocument();
    });

    it('falls back to the old assumption when the server could not answer', () => {
      // A first-ever visit: no timezone cookie yet, so there is no honest
      // answer to give and the client does what it always did.
      dayIsLoading();
      renderFeed(undefined);

      expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
      expect(screen.getByTestId('logging-day-skeleton')).toBeInTheDocument();
    });
  });
});
