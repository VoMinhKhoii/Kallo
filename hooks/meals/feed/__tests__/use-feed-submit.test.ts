import { describe, expect, it, vi } from 'vitest';
import type { AnalyzeOutcome } from '@/lib/ai/streaming/client-state';
import type { ChatMessage } from '@/lib/core/types/meal';
import { useFeedSubmit } from '../use-feed-submit';

function useSubmitHarness(outcome: AnalyzeOutcome = 'staged') {
  const analyze = vi.fn(async (_input: unknown, start?: () => void) => {
    if (outcome !== 'consentDeclined') start?.();
    return outcome;
  });
  const onStart = vi.fn();
  const consentRefusal = { onStart: vi.fn(), onRefused: vi.fn() };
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
    consentRefusal,
  });

  const submit = (message = 'Phở bò') => handleSubmit({ message, onStart });
  return { analyze, onStart, messages, submit, consentRefusal };
}

describe('useFeedSubmit', () => {
  it('date-scopes optimistic messages and analysis requests', async () => {
    const { analyze, onStart, messages, submit } = useSubmitHarness();

    expect(await submit()).toBe('staged');

    expect(onStart).toHaveBeenCalledOnce();
    expect(analyze).toHaveBeenCalledWith(
      {
        message: 'Phở bò',
        loggedDate: '2026-04-06',
        timezoneOffset: expect.any(Number),
        attemptId: expect.any(String),
      },
      expect.any(Function)
    );
    expect(messages).toHaveLength(3);
    expect(
      messages.every((message) => message.loggedDate === '2026-04-06')
    ).toBe(true);
  });

  it('shows nothing and leaves the composer alone while consent is declined', async () => {
    const { messages, submit, onStart } = useSubmitHarness('consentDeclined');

    expect(await submit()).toBe('consentDeclined');

    expect(onStart).not.toHaveBeenCalled();
    expect(messages.map((m) => m.id)).toEqual(['earlier-user']);
  });

  it('takes back its exchange and raises the consent note on a repeated refusal', async () => {
    const { messages, submit, consentRefusal } =
      useSubmitHarness('consentRefused');

    expect(await submit()).toBe('consentRefused');

    expect(messages.map((m) => m.id)).toEqual(['earlier-user']);
    expect(consentRefusal.onStart).toHaveBeenCalledOnce();
    expect(consentRefusal.onRefused).toHaveBeenCalledOnce();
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
