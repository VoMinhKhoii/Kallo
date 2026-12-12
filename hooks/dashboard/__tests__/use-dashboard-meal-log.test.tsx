import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  Activity,
  type ReactNode,
  useEffect,
  useSyncExternalStore,
} from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StreamAnalyzeInput } from '@/hooks/meals/analysis/use-stream-analysis';
import {
  type AnalyzeOutcome,
  INITIAL_STREAM_STATE,
  type StreamAnalysisState,
} from '@/lib/ai/streaming/client-state';
import type { ParsedMeal } from '@/lib/core/types/meal';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import { useDashboardMealLog } from '../use-dashboard-meal-log';

const fake = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const store = { state: null as unknown };
  return {
    store,
    listeners,
    analyze: vi.fn(),
    reset: vi.fn(),
    abortOnHide: vi.fn(),
    confirm: vi.fn(),
    openPaywall: vi.fn(),
    toastSuccess: vi.fn(() => 'toast-id'),
  };
});

function setStream(patch: Partial<StreamAnalysisState>) {
  fake.store.state = {
    ...(fake.store.state as StreamAnalysisState),
    ...patch,
  };
  for (const listener of fake.listeners) listener();
}

vi.mock('@/hooks/meals/analysis/use-stream-analysis', () => ({
  useStreamAnalysis: () => {
    const state = useSyncExternalStore(
      (listener) => {
        fake.listeners.add(listener);
        return () => fake.listeners.delete(listener);
      },
      () => fake.store.state as StreamAnalysisState
    );
    useEffect(() => () => fake.abortOnHide(), []);
    return {
      ...state,
      analyze: fake.analyze,
      reset: fake.reset,
      cancel: vi.fn(),
    };
  },
}));

vi.mock('@/hooks/meals/mutations/use-confirm-meal', async () => {
  const { useMutation } = await import('@tanstack/react-query');
  return {
    useConfirmMeal: () =>
      useMutation({
        mutationFn: (variables: unknown) => fake.confirm(variables),
      }),
  };
});

vi.mock('@/hooks/meals/mutations/use-delete-meal', () => ({
  useDeleteMeal: () => ({ mutate: vi.fn() }),
}));

vi.mock('sonner', () => ({
  toast: { success: fake.toastSuccess, dismiss: vi.fn() },
}));

const RESULT = { items: [] } as unknown as ParsedMeal;

const aiConsent = {
  consented: true,
  ensure: async () => true,
  onRequired: async () => true,
} as unknown as AiConsentGate;

function stagedRun(analysisId: string) {
  return async (): Promise<AnalyzeOutcome> => {
    setStream({ status: 'connecting', isAnalyzing: true });
    await Promise.resolve();
    setStream({
      status: 'done',
      result: RESULT,
      analysisId,
      isAnalyzing: false,
    });
    return 'staged';
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

let mode: 'visible' | 'hidden' = 'visible';

function renderMealLog({ strict = false }: { strict?: boolean } = {}) {
  const client = new QueryClient();
  function Page({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <Activity mode={mode}>{children}</Activity>
      </QueryClientProvider>
    );
  }
  const view = renderHook(
    () =>
      useDashboardMealLog({
        userId: 'user-1',
        todayDate: '2026-12-10',
        aiConsent,
        openPaywall: fake.openPaywall,
      }),
    { wrapper: Page, reactStrictMode: strict }
  );
  return {
    ...view,
    show: (next: 'visible' | 'hidden') => {
      mode = next;
      view.rerender();
    },
  };
}

function attemptIdOf(call: number): string | undefined {
  return (fake.analyze.mock.calls[call]?.[0] as StreamAnalyzeInput).attemptId;
}

describe('useDashboardMealLog', () => {
  beforeEach(() => {
    mode = 'visible';
    fake.store.state = { ...INITIAL_STREAM_STATE };
    fake.listeners.clear();
    fake.analyze.mockReset();
    fake.confirm.mockReset();
    fake.openPaywall.mockReset();
    fake.toastSuccess.mockClear();
    fake.abortOnHide.mockReset();
    fake.reset.mockReset();
    fake.reset.mockImplementation(() => setStream(INITIAL_STREAM_STATE));
  });

  it('opens the paywall and hands the text back when the user is locked', async () => {
    fake.analyze.mockImplementation(async (): Promise<AnalyzeOutcome> => {
      setStream({
        status: 'paymentRequired',
        error: 'Premium required',
        isAnalyzing: false,
      });
      return 'paymentRequired';
    });
    const { result } = renderMealLog();

    await act(async () => {
      result.current.submit('two eggs on toast');
    });

    expect(fake.openPaywall).toHaveBeenCalledTimes(1);
    expect(result.current.restoredDraft?.text).toBe('two eggs on toast');
    expect(result.current.streaming.error).toBeNull();
    expect(result.current.streaming.isActive).toBe(false);
  });

  it('keeps a failed save on screen and retries under the same attempt id', async () => {
    fake.analyze.mockImplementation(stagedRun('analysis-1'));
    fake.confirm.mockRejectedValue(new Error('Could not save'));
    const { result } = renderMealLog();

    await act(async () => {
      result.current.submit('bowl of oatmeal');
    });

    await waitFor(() =>
      expect(result.current.streaming.error).toBe('streaming.saveFailed')
    );
    expect(fake.confirm).toHaveBeenCalledTimes(1);
    expect(result.current.streaming.isActive).toBe(false);

    await act(async () => {
      result.current.streaming.onRetry();
    });

    expect(fake.analyze).toHaveBeenCalledTimes(2);
    expect(attemptIdOf(1)).toBe(attemptIdOf(0));
    expect(
      (fake.analyze.mock.calls[1]?.[0] as StreamAnalyzeInput).message
    ).toBe('bowl of oatmeal');
  });

  it('saves a staged analysis once however often the hook re-renders', async () => {
    fake.analyze.mockImplementation(stagedRun('analysis-2'));
    const save = deferred<unknown>();
    fake.confirm.mockReturnValue(save.promise);
    const { result, rerender } = renderMealLog();

    await act(async () => {
      result.current.submit('chicken salad');
    });
    rerender();
    rerender();

    await waitFor(() => expect(fake.confirm).toHaveBeenCalledTimes(1));
    expect(fake.confirm.mock.calls[0]?.[0]).toMatchObject({
      analysisId: 'analysis-2',
      rawInput: 'chicken salad',
      originDate: '2026-12-10',
    });
    expect(result.current.streaming.isActive).toBe(true);
    expect(result.current.streaming.ticker?.key).toBe('saving');

    await act(async () => {
      save.resolve({ meal: { id: 'meal-1' } });
    });

    expect(fake.toastSuccess).toHaveBeenCalledTimes(1);
    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.streaming.error).toBeNull();
    expect(result.current.restoredDraft).toBeNull();

    rerender();
    expect(fake.confirm).toHaveBeenCalledTimes(1);
  });

  it('hands the text back when the user declines AI consent', async () => {
    fake.analyze.mockImplementation(async (): Promise<AnalyzeOutcome> => {
      setStream({ ...INITIAL_STREAM_STATE, status: 'consentRequired' });
      return 'consentDeclined';
    });
    const { result } = renderMealLog();

    await act(async () => {
      result.current.submit('pho bo');
    });

    expect(result.current.restoredDraft?.text).toBe('pho bo');
    expect(result.current.streaming.isActive).toBe(false);
    expect(fake.openPaywall).not.toHaveBeenCalled();
    expect(fake.confirm).not.toHaveBeenCalled();
  });

  it('hands the text back when the analysis is aborted, and resubmits it under the same attempt id', async () => {
    fake.analyze.mockImplementation(() => {
      setStream({ status: 'connecting', isAnalyzing: true });
      return new Promise<AnalyzeOutcome>((resolve) => {
        fake.abortOnHide.mockImplementation(() => resolve('aborted'));
      });
    });
    const { result, show } = renderMealLog();

    await act(async () => {
      result.current.submit('banh mi');
    });
    expect(result.current.streaming.isActive).toBe(true);

    await act(async () => show('hidden'));
    await act(async () => show('visible'));

    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.streaming.error).toBeNull();
    expect(result.current.restoredDraft?.text).toBe('banh mi');
    expect(fake.reset).toHaveBeenCalled();

    fake.analyze.mockImplementation(async () => 'aborted');
    await act(async () => {
      result.current.submit('banh mi');
    });
    expect(attemptIdOf(1)).toBe(attemptIdOf(0));
    expect(result.current.restoredDraft?.text).toBe('banh mi');

    await act(async () => {
      result.current.submit('banh mi with pate');
    });
    expect(attemptIdOf(2)).not.toBe(attemptIdOf(0));
    expect(fake.confirm).not.toHaveBeenCalled();
  });

  it('confirms an analysis that completed while hidden once, under Strict Mode', async () => {
    fake.analyze.mockImplementation(() => {
      setStream({ status: 'connecting', isAnalyzing: true });
      return new Promise<AnalyzeOutcome>(() => {});
    });
    fake.confirm.mockReturnValue(deferred<unknown>().promise);
    const { result, show } = renderMealLog({ strict: true });

    await act(async () => {
      result.current.submit('rice and fish');
    });
    await act(async () => show('hidden'));
    await act(async () => {
      setStream({
        status: 'done',
        result: RESULT,
        analysisId: 'analysis-4',
        isAnalyzing: false,
      });
    });
    await act(async () => show('visible'));

    await waitFor(() => expect(fake.confirm).toHaveBeenCalled());
    await act(async () => {
      await Promise.resolve();
    });
    expect(fake.confirm).toHaveBeenCalledTimes(1);
    expect(result.current.streaming.ticker?.key).toBe('saving');
  });

  it('lands a save that settles while the page is hidden', async () => {
    fake.analyze.mockImplementation(stagedRun('analysis-3'));
    const save = deferred<unknown>();
    fake.confirm.mockReturnValue(save.promise);
    const { result, show } = renderMealLog();

    await act(async () => {
      result.current.submit('greek yogurt');
    });
    await waitFor(() => expect(fake.confirm).toHaveBeenCalledTimes(1));

    await act(async () => show('hidden'));
    await act(async () => {
      save.resolve({ meal: { id: 'meal-3' } });
    });
    await act(async () => show('visible'));

    expect(fake.toastSuccess).toHaveBeenCalledTimes(1);
    expect(result.current.streaming.isActive).toBe(false);
    expect(result.current.restoredDraft).toBeNull();
  });
});
