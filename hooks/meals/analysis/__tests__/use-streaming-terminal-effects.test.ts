// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useStreamingTerminalEffects } from '@/hooks/meals/analysis/use-streaming-terminal-effects';
import type { StreamAnalysisState } from '@/lib/ai/streaming/client-state';
import type { ChatMessage } from '@/lib/core/types/meal';

const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: { error: (msg: string) => toastError(msg) },
}));

function baseStream(
  overrides: Partial<StreamAnalysisState>
): StreamAnalysisState & { reset: () => void } {
  return {
    status: 'idle',
    items: [],
    completedItems: [],
    result: null,
    cheatSpec: null,
    analysisId: null,
    loggedAt: null,
    error: null,
    retryable: false,
    reason: null,
    dailyLimit: false,
    isAnalyzing: false,
    reset: vi.fn(),
    ...overrides,
  };
}

describe('useStreamingTerminalEffects — paymentRequired', () => {
  it('opens the paywall, drops the streaming bubble, and does not toast', () => {
    const onPaymentRequired = vi.fn();
    const setStreamingMsgId = vi.fn();
    const setMessages = vi.fn();
    const stream = baseStream({
      status: 'paymentRequired',
      error: 'Upgrade to Kallo Premium to analyze meals with AI.',
    });

    renderHook(() =>
      useStreamingTerminalEffects({
        stream,
        streamingMsgId: 'msg-1',
        setStreamingMsgId,
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
        onPaymentRequired,
      })
    );

    expect(onPaymentRequired).toHaveBeenCalledTimes(1);
    expect(setStreamingMsgId).toHaveBeenCalledWith(null);
    expect(stream.reset).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();

    const updater = setMessages.mock.calls[0][0] as (
      prev: ChatMessage[]
    ) => ChatMessage[];
    const next = updater([
      { id: 'msg-1', role: 'assistant', content: '', timestamp: new Date() },
      { id: 'msg-2', role: 'assistant', content: '', timestamp: new Date() },
    ] as ChatMessage[]);
    expect(next.map((m) => m.id)).toEqual(['msg-2']);
  });

  it('hands the paywall the streaming id before dropping the bubble', () => {
    const calls: string[] = [];
    const onPaymentRequired = vi.fn((msgId: string) =>
      calls.push(`pricing:${msgId}`)
    );
    const setMessages = vi.fn(() => calls.push('drop'));

    renderHook(() =>
      useStreamingTerminalEffects({
        stream: baseStream({ status: 'paymentRequired' }),
        streamingMsgId: 'msg-1',
        setStreamingMsgId: vi.fn(),
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
        onPaymentRequired,
      })
    );

    expect(calls).toEqual(['pricing:msg-1', 'drop']);
  });

  it('opens the paywall but keeps a retried failed card in its slot', () => {
    const onPaymentRequired = vi.fn();
    const setMessages = vi.fn();
    const restoreRetry = vi.fn(() => true);
    const stream = baseStream({ status: 'paymentRequired' });

    renderHook(() =>
      useStreamingTerminalEffects({
        stream,
        streamingMsgId: 'msg-1',
        setStreamingMsgId: vi.fn(),
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
        onPaymentRequired,
        restoreRetry,
      })
    );

    expect(onPaymentRequired).toHaveBeenCalledWith('msg-1');
    expect(restoreRetry).toHaveBeenCalledWith('msg-1');
    expect(setMessages).not.toHaveBeenCalled();
    expect(stream.reset).toHaveBeenCalledTimes(1);
  });

  it('still retracts a fresh submission when the retry hook does not own it', () => {
    const setMessages = vi.fn();

    renderHook(() =>
      useStreamingTerminalEffects({
        stream: baseStream({ status: 'paymentRequired' }),
        streamingMsgId: 'msg-1',
        setStreamingMsgId: vi.fn(),
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
        onPaymentRequired: vi.fn(),
        restoreRetry: () => false,
      })
    );

    const updater = setMessages.mock.calls[0][0] as (
      prev: ChatMessage[]
    ) => ChatMessage[];
    const next = updater([
      { id: 'msg-1', role: 'assistant', content: '', timestamp: new Date() },
      { id: 'msg-2', role: 'assistant', content: '', timestamp: new Date() },
    ] as ChatMessage[]);
    expect(next.map((m) => m.id)).toEqual(['msg-2']);
  });

  it('does nothing when there is no active streaming message', () => {
    const onPaymentRequired = vi.fn();
    const stream = baseStream({ status: 'paymentRequired' });

    renderHook(() =>
      useStreamingTerminalEffects({
        stream,
        streamingMsgId: null,
        setStreamingMsgId: vi.fn(),
        setMessages: vi.fn(),
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
        onPaymentRequired,
      })
    );

    expect(onPaymentRequired).not.toHaveBeenCalled();
  });
});

describe('useStreamingTerminalEffects — consentRequired', () => {
  it('ends the run without deleting any card, opening the paywall, or toasting', () => {
    const onPaymentRequired = vi.fn();
    const setStreamingMsgId = vi.fn();
    const setMessages = vi.fn();
    const stream = baseStream({ status: 'consentRequired' });

    renderHook(() =>
      useStreamingTerminalEffects({
        stream,
        streamingMsgId: 'msg-1',
        setStreamingMsgId,
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
        onPaymentRequired,
      })
    );

    expect(setMessages).not.toHaveBeenCalled();
    expect(onPaymentRequired).not.toHaveBeenCalled();
    expect(setStreamingMsgId).toHaveBeenCalledWith(null);
    expect(stream.reset).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });
});

describe('useStreamingTerminalEffects — staged meal', () => {
  it("dates the finished card with the server's stamp, not the browser clock", () => {
    const opened = new Date('2026-11-10T05:46:00.000Z');
    const card: ChatMessage = {
      id: 'msg-1',
      role: 'assistant',
      content: '',
      loggedDate: '2026-11-10',
      timestamp: opened,
      isStreaming: true,
    };
    let messages: ChatMessage[] = [card];
    const setMessages = vi.fn((update) => {
      messages = typeof update === 'function' ? update(messages) : update;
    });
    const stream = baseStream({
      status: 'done',
      result: { mealName: 'banana', items: [], totalMacros: {} } as never,
      analysisId: 'analysis-1',
      loggedAt: '2026-11-10T09:06:00.000Z',
    });

    renderHook(() =>
      useStreamingTerminalEffects({
        stream,
        streamingMsgId: 'msg-1',
        setStreamingMsgId: vi.fn(),
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef: { current: null },
      })
    );

    expect(messages[0].analysisId).toBe('analysis-1');
    expect(messages[0].timestamp.toISOString()).toBe(
      '2026-11-10T09:06:00.000Z'
    );
  });
});

describe('useStreamingTerminalEffects — a failed attempt', () => {
  function failWith(
    overrides: Partial<StreamAnalysisState>,
    lastErrorRef: { current: string | null } = { current: null }
  ) {
    let messages: ChatMessage[] = [
      {
        id: 'msg-1',
        role: 'assistant',
        content: '',
        userInput: 'phở bò tái',
        timestamp: new Date(),
        isStreaming: true,
      },
    ];
    const setMessages = vi.fn((update) => {
      messages = typeof update === 'function' ? update(messages) : update;
    });
    const onFailed = vi.fn();
    renderHook(() =>
      useStreamingTerminalEffects({
        stream: baseStream({ status: 'error', ...overrides }),
        streamingMsgId: 'msg-1',
        setStreamingMsgId: vi.fn(),
        setMessages,
        scrollToBottom: vi.fn(),
        lastAnalysisIdRef: { current: null },
        lastErrorRef,
        onFailed,
      })
    );
    return { messages: () => messages, setMessages, onFailed };
  }

  it('turns the slot into one failed card with no toast and no raw error', () => {
    const run = failWith({
      error: 'Analysis stream ended unexpectedly',
      retryable: true,
    });

    expect(toastError).not.toHaveBeenCalled();
    expect(run.onFailed).toHaveBeenCalledWith('msg-1', { retryable: true });
    const [card] = run.messages();
    expect(card.isStreaming).toBe(false);
    expect(card.failure).toEqual({ retryable: true });
    expect(card.content).toBe('');
    expect(card.userInput).toBe('phở bò tái');
  });

  it('carries a non-retryable failure and its localized reason', () => {
    const run = failWith({
      error: 'Đã dùng hết 30 lượt hôm nay',
      retryable: false,
      reason: 'Đã dùng hết 30 lượt hôm nay',
    });

    expect(run.messages()[0].failure).toEqual({
      retryable: false,
      reason: 'Đã dùng hết 30 lượt hôm nay',
    });
  });

  it('settles a repeated identical error instead of leaving a spinner', () => {
    const lastErrorRef = { current: null as string | null };
    failWith(
      { error: 'Failed to process meal', retryable: true },
      lastErrorRef
    );
    expect(lastErrorRef.current).toBe('Failed to process meal');

    const again = failWith(
      { error: 'Failed to process meal', retryable: true },
      lastErrorRef
    );
    expect(again.onFailed).toHaveBeenCalledWith('msg-1', {
      retryable: true,
    });
    expect(again.messages()[0].isStreaming).toBe(false);
    expect(again.messages()[0].failure).toEqual({ retryable: true });
  });

  it('marks a used-up daily allowance as its own non-retryable failure', () => {
    const run = failWith({
      error: 'You have used today’s 30 AI meal logs.',
      retryable: false,
      reason: 'You have used today’s 30 AI meal logs.',
      dailyLimit: true,
    });

    const failure = { retryable: false, dailyLimit: true };
    expect(run.onFailed).toHaveBeenCalledWith('msg-1', failure);
    expect(run.messages()[0].failure).toEqual(failure);
    expect(run.messages()[0].isStreaming).toBe(false);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('settles an error that arrives with no message', () => {
    const run = failWith({ error: null, retryable: true });
    expect(run.messages()[0].isStreaming).toBe(false);
    expect(run.messages()[0].failure).toEqual({ retryable: true });
  });
});
