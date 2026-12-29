// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useFailedAttemptRetry } from '@/hooks/meals/analysis/use-failed-attempt-retry';
import type { StreamAnalyzeInput } from '@/hooks/meals/analysis/use-stream-analysis';
import { useSubmitGuard } from '@/hooks/ui/use-submit-guard';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { ChatMessage } from '@/lib/core/types/meal';

const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    error: (msg: string, options?: { id?: string }) => toastError(msg, options),
  },
}));

const request: StreamAnalyzeInput = {
  message: 'phở bò tái',
  loggedDate: '2026-12-14',
  timezoneOffset: -420,
  attemptId: 'attempt-1',
  refs: [{ kind: 'meal', id: 'meal-9' }] as never,
  displayText: 'phở bò tái /bánh quẩy',
  mode: 'cheat',
  cheatIntensity: 'heavy',
};

const asked: ChatMessage = {
  id: 'user-1',
  role: 'user',
  content: 'phở bò tái',
  loggedDate: '2026-12-14',
  timestamp: new Date('2026-12-14T05:00:00Z'),
};

const failed: ChatMessage = {
  id: 'msg-1',
  role: 'assistant',
  content: '',
  userInput: 'phở bò tái',
  loggedDate: '2026-12-14',
  timestamp: new Date('2026-12-14T05:00:00Z'),
  attemptId: 'attempt-1',
  failure: { retryable: true },
};

const newer: ChatMessage = {
  id: 'msg-2',
  role: 'assistant',
  content: '',
  userInput: 'cơm tấm',
  loggedDate: '2026-12-14',
  timestamp: new Date('2026-12-14T06:00:00Z'),
  analysisId: 'analysis-2',
};

function setup(options: {
  outcomes?: AnalyzeOutcome[];
  isAnalyzing?: boolean;
  initial?: ChatMessage[];
}) {
  const outcomes = [...(options.outcomes ?? ['notStaged'])];
  const analyze = vi.fn(async (_: StreamAnalyzeInput) => {
    return outcomes.shift() ?? 'notStaged';
  });
  const getRequest = vi.fn(() => request);
  const setStreamingMsgId = vi.fn();
  const { result } = renderHook(() => {
    const [messages, setMessages] = useState<ChatMessage[]>(
      options.initial ?? [asked, failed, newer]
    );
    const lastAnalysisIdRef = useRef<string | null>('analysis-old');
    const lastErrorRef = useRef<string | null>('Failed to process meal');
    const { guard } = useSubmitGuard();
    const hook = useFailedAttemptRetry({
      stream: {
        analyze,
        isAnalyzing: options.isAnalyzing ?? false,
        getRequest,
      },
      setMessages,
      setStreamingMsgId,
      lastAnalysisIdRef,
      lastErrorRef,
      guard,
    });
    return { ...hook, messages, setMessages, lastErrorRef };
  });
  return { result, analyze, setStreamingMsgId };
}

describe('useFailedAttemptRetry', () => {
  it('shows one localized toast per failure, never the raw error', () => {
    toastError.mockClear();
    const { result } = setup({});
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));
    act(() =>
      result.current.rememberFailed('msg-1', {
        retryable: true,
        reason: 'Your last meal is still analyzing',
      })
    );

    expect(toastError).toHaveBeenNthCalledWith(1, 'failedAttempt.message', {
      id: 'analysis-failed-msg-1',
    });
    expect(toastError).toHaveBeenNthCalledWith(
      2,
      'Your last meal is still analyzing',
      { id: 'analysis-failed-msg-1' }
    );
  });

  it('offers Try again only after the failed request was remembered', () => {
    const { result } = setup({});
    expect(result.current.failedAttempt.canRetry(failed)).toBe(false);

    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    expect(result.current.failedAttempt.canRetry(failed)).toBe(true);
  });

  it('never offers Try again for a non-retryable failure', () => {
    const { result, analyze } = setup({});
    const final = { ...failed, failure: { retryable: false } };
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    expect(result.current.failedAttempt.canRetry(final)).toBe(false);
    act(() => result.current.failedAttempt.onRetry(final));
    expect(analyze).not.toHaveBeenCalled();
  });

  it('re-sends the exact request into the same slot, never a new card', async () => {
    const { result, analyze, setStreamingMsgId } = setup({});
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(analyze.mock.calls[0][0]).toBe(request);
    expect(setStreamingMsgId).toHaveBeenCalledWith('msg-1');
    expect(result.current.lastErrorRef.current).toBeNull();
    const ids = result.current.messages.map((m) => m.id);
    expect(ids).toEqual(['user-1', 'msg-1', 'msg-2']);
    const slot = result.current.messages[1];
    expect(slot.isStreaming).toBe(true);
    expect(slot.failure).toBeUndefined();
  });

  it('can retry again after the retry fails the same way', async () => {
    const { result, analyze } = setup({
      outcomes: ['notStaged', 'staged'],
    });
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });
    act(() => {
      result.current.setMessages((prev) =>
        prev.map((m) =>
          m.id === 'msg-1'
            ? { ...m, isStreaming: false, failure: { retryable: true } }
            : m
        )
      );
      result.current.rememberFailed('msg-1', { retryable: true });
    });
    expect(result.current.failedAttempt.canRetry(failed)).toBe(true);

    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });

    expect(analyze).toHaveBeenCalledTimes(2);
    expect(analyze.mock.calls[1][0]).toBe(request);
    expect(result.current.failedAttempt.canRetry(failed)).toBe(false);
  });

  it('puts the failed card back when consent is declined', async () => {
    const { result } = setup({ outcomes: ['consentDeclined'] });
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });

    expect(result.current.messages[1]).toBe(failed);
    expect(result.current.failedAttempt.canRetry(failed)).toBe(true);
  });

  it.each(['paymentRequired', 'aborted'] as const)(
    'puts the failed card back in its slot when the retry ends %s',
    async (outcome) => {
      const { result, analyze } = setup({ outcomes: [outcome] });
      act(() => result.current.rememberFailed('msg-1', { retryable: true }));

      await act(async () => {
        result.current.failedAttempt.onRetry(failed);
      });

      expect(result.current.messages).toEqual([asked, failed, newer]);
      expect(result.current.messages[1]).toBe(failed);
      expect(result.current.failedAttempt.canRetry(failed)).toBe(true);
      expect(analyze).toHaveBeenCalledTimes(1);
    }
  );

  it('restores the retried slot for a gate seen mid-run, before or after the run settles', async () => {
    let settle: (outcome: AnalyzeOutcome) => void = () => {};
    const { result, analyze } = setup({});
    analyze.mockImplementationOnce(
      () =>
        new Promise<AnalyzeOutcome>((resolve) => {
          settle = resolve;
        })
    );
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));
    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });
    expect(result.current.messages[1].isStreaming).toBe(true);

    let restored = false;
    act(() => {
      restored = result.current.restoreRetry('msg-1');
    });
    expect(restored).toBe(true);
    expect(result.current.messages[1]).toBe(failed);

    await act(async () => settle('paymentRequired'));
    act(() => {
      restored = result.current.restoreRetry('msg-1');
    });
    expect(restored).toBe(true);
    expect(result.current.messages).toEqual([asked, failed, newer]);
    expect(result.current.failedAttempt.canRetry(failed)).toBe(true);
  });

  it('never restores a fresh submission, so its gate keeps retracting it', () => {
    const { result } = setup({});
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    let restored = true;
    act(() => {
      restored = result.current.restoreRetry('msg-fresh');
    });

    expect(restored).toBe(false);
    expect(result.current.messages).toEqual([asked, failed, newer]);
  });

  it('forgets the failed request and the retried slot after a successful retry', async () => {
    const { result } = setup({ outcomes: ['staged'] });
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });

    let restored = true;
    act(() => {
      restored = result.current.restoreRetry('msg-1');
    });
    expect(restored).toBe(false);
    expect(result.current.failedAttempt.canRetry(failed)).toBe(false);
    expect(result.current.messages[1].isStreaming).toBe(true);
  });

  it('stops restoring a slot once a retried card is discarded', async () => {
    const { result } = setup({ outcomes: ['paymentRequired'] });
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));
    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });

    act(() => result.current.failedAttempt.onDiscard(failed));

    let restored = true;
    act(() => {
      restored = result.current.restoreRetry('msg-1');
    });
    expect(restored).toBe(false);
    expect(result.current.messages.map((m) => m.id)).toEqual(['msg-2']);
  });

  it('does nothing while another run is busy', async () => {
    const { result, analyze } = setup({ isAnalyzing: true });
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    await act(async () => {
      result.current.failedAttempt.onRetry(failed);
    });

    expect(result.current.failedAttempt.isBusy).toBe(true);
    expect(analyze).not.toHaveBeenCalled();
  });

  it('discards only this exchange, locally', () => {
    const { result, analyze } = setup({});
    act(() => result.current.rememberFailed('msg-1', { retryable: true }));

    act(() => result.current.failedAttempt.onDiscard(failed));

    expect(result.current.messages.map((m) => m.id)).toEqual(['msg-2']);
    expect(result.current.failedAttempt.canRetry(failed)).toBe(false);
    expect(analyze).not.toHaveBeenCalled();
  });
});
