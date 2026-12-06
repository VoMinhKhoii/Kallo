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
