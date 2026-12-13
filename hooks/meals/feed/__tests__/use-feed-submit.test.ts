import { describe, expect, it, vi } from 'vitest';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { ChatMessage } from '@/lib/core/types/meal';
import { useFeedSubmit } from '../use-feed-submit';

function useSubmitHarness(outcome: AnalyzeOutcome = 'staged') {
  const analyze = vi.fn().mockResolvedValue(outcome);
  const onStart = vi.fn();
  const earlier: ChatMessage = {
    id: 'earlier-user',
    role: 'user',
    content: 'Cơm tấm',
    loggedDate: '2026-04-06',
    timestamp: new Date(),
  };
  const messages: ChatMessage[] = [earlier];

  const { handleSubmit } = useFeedSubmit({
    stream: { isAnalyzing: false, analyze },
    selectedDate: '2026-04-06',
    setMessages: (updater) => {
      const next = typeof updater === 'function' ? updater(messages) : updater;
      messages.splice(0, messages.length, ...next);
    },
    setStreamingMsgId: vi.fn(),
    scrollToBottom: vi.fn(),
    guard: (fn) => fn(),
    lastAnalysisIdRef: { current: null },
    lastErrorRef: { current: null },
  });

  const submit = (message = 'Phở bò') => handleSubmit({ message, onStart });
  return { analyze, onStart, messages, submit };
}

describe('useFeedSubmit', () => {
  it('date-scopes optimistic messages and analysis requests', async () => {
    const { analyze, onStart, messages, submit } = useSubmitHarness();

    expect(await submit()).toBe('staged');

    expect(onStart).toHaveBeenCalledOnce();
    expect(analyze).toHaveBeenCalledWith({
      message: 'Phở bò',
      loggedDate: '2026-04-06',
      timezoneOffset: expect.any(Number),
      attemptId: expect.any(String),
    });
    expect(messages).toHaveLength(3);
    expect(
      messages.every((message) => message.loggedDate === '2026-04-06')
    ).toBe(true);
  });

  it('takes back only its own exchange and leaves restoration to the composer', async () => {
    const { messages, submit } = useSubmitHarness('consentDeclined');

    expect(await submit()).toBe('consentDeclined');

    expect(messages.map((m) => m.id)).toEqual(['earlier-user']);
  });

  it('keeps the exchange for any other unstaged end (the error card owns it)', async () => {
    const { messages, submit } = useSubmitHarness('notStaged');

    expect(await submit()).toBe('notStaged');

    expect(messages).toHaveLength(3);
  });

  it('leaves validation failures in the composer', async () => {
    const { onStart, analyze, submit } = useSubmitHarness();
    await submit('123');
    expect(onStart).not.toHaveBeenCalled();
    expect(analyze).not.toHaveBeenCalled();
  });
});
