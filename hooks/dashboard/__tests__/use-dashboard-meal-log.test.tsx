import { act, renderHook } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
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

interface ConfirmCallbacks {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
  onSettled?: () => void;
}

const fake = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const store = { state: null as unknown };
  return {
    store,
    listeners,
    analyze: vi.fn(),
    reset: vi.fn(),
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
    return {
      ...state,
      analyze: fake.analyze,
      reset: fake.reset,
      cancel: vi.fn(),
    };
  },
}));

vi.mock('@/hooks/meals/mutations/use-confirm-meal', () => ({
  useConfirmMeal: () => ({ mutate: fake.confirm }),
}));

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

function renderMealLog() {
  return renderHook(() =>
    useDashboardMealLog({
      userId: 'user-1',
      todayDate: '2026-12-10',
      aiConsent,
      openPaywall: fake.openPaywall,
    })
  );
}

function attemptIdOf(call: number): string | undefined {
  return (fake.analyze.mock.calls[call]?.[0] as StreamAnalyzeInput).attemptId;
}

describe('useDashboardMealLog', () => {
  beforeEach(() => {
    fake.store.state = { ...INITIAL_STREAM_STATE };
    fake.listeners.clear();
    fake.analyze.mockReset();
    fake.confirm.mockReset();
    fake.openPaywall.mockReset();
    fake.toastSuccess.mockClear();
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
    fake.confirm.mockImplementation(
      (_vars: unknown, callbacks: ConfirmCallbacks) => {
        callbacks.onError?.(new Error('Could not save'));
        callbacks.onSettled?.();
      }
    );
    const { result } = renderMealLog();

    await act(async () => {
      result.current.submit('bowl of oatmeal');
    });

    expect(fake.confirm).toHaveBeenCalledTimes(1);
    expect(result.current.streaming.error).toBe('streaming.saveFailed');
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
    let pending: ConfirmCallbacks | undefined;
    fake.confirm.mockImplementation(
      (_vars: unknown, callbacks: ConfirmCallbacks) => {
        pending = callbacks;
      }
    );
    const { result, rerender } = renderMealLog();

    await act(async () => {
      result.current.submit('chicken salad');
    });
    rerender();
    rerender();

    expect(fake.confirm).toHaveBeenCalledTimes(1);
    expect(fake.confirm.mock.calls[0]?.[0]).toMatchObject({
      analysisId: 'analysis-2',
      rawInput: 'chicken salad',
      originDate: '2026-12-10',
    });
    expect(result.current.streaming.isActive).toBe(true);
    expect(result.current.streaming.ticker?.key).toBe('saving');

    act(() => {
      pending?.onSuccess?.();
      pending?.onSettled?.();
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
});
