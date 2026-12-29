// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useDailyLimitNotice } from '@/hooks/meals/analysis/use-daily-limit-notice';
import type { StreamAnalyzeInput } from '@/hooks/meals/analysis/use-stream-analysis';
import type { ChatMessage } from '@/lib/core/types/meal';

const request: StreamAnalyzeInput = {
  message: 'chicken and rice with a fried egg',
  loggedDate: '2026-12-15',
  timezoneOffset: -420,
  attemptId: 'attempt-1',
};

const asked: ChatMessage = {
  id: 'user-1',
  role: 'user',
  content: request.message,
  loggedDate: '2026-12-15',
  timestamp: new Date('2026-12-15T09:00:00Z'),
};

const slot: ChatMessage = {
  id: 'msg-1',
  role: 'assistant',
  content: '',
  userInput: request.message,
  loggedDate: '2026-12-15',
  timestamp: new Date('2026-12-15T09:00:00Z'),
  failure: { retryable: false, dailyLimit: true },
};

function setup(options: {
  placed: boolean;
  selectedDate?: string;
  request?: StreamAnalyzeInput | null;
}) {
  const placeNote = vi.fn(() => options.placed);
  const enterManually = vi.fn();
  const { result } = renderHook(() => {
    const [messages, setMessages] = useState<ChatMessage[]>([asked, slot]);
    const hook = useDailyLimitNotice({
      getRequest: () =>
        options.request === undefined ? request : options.request,
      selectedDate: options.selectedDate ?? '2026-12-15',
      setMessages,
      placeNote,
      enterManually,
      focusComposer: vi.fn(),
    });
    return { ...hook, messages };
  });
  return { result, placeNote, enterManually };
}

describe('useDailyLimitNotice', () => {
  it('moves the note back to a free composer and leaves no failed card', () => {
    const { result, placeNote } = setup({ placed: true });

    act(() => result.current.onDailyLimit('msg-1'));

    expect(placeNote).toHaveBeenCalledWith(request.message);
    expect(result.current.messages).toEqual([]);
    expect(result.current.notice.open).toBe(true);
  });

  it('keeps the note on its card when newer typing holds the composer', () => {
    const { result } = setup({ placed: false });

    act(() => result.current.onDailyLimit('msg-1'));

    expect(result.current.messages.map((m) => m.id)).toEqual([
      'user-1',
      'msg-1',
    ]);
    expect(result.current.notice.open).toBe(true);
  });

  it('restores the label the user saw when picks rode along', () => {
    const { result, placeNote } = setup({
      placed: true,
      request: { ...request, displayText: 'chicken and rice /fried egg' },
    });

    act(() => result.current.onDailyLimit('msg-1'));

    expect(placeNote).toHaveBeenCalledWith('chicken and rice /fried egg');
  });

  it('never writes a note into another day’s composer', () => {
    const { result, placeNote } = setup({
      placed: true,
      selectedDate: '2026-12-16',
    });

    act(() => result.current.onDailyLimit('msg-1'));

    expect(placeNote).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(2);
  });

  it('opens the manual flow on Enter manually and resends nothing', () => {
    const { result, enterManually } = setup({ placed: true });
    act(() => result.current.onDailyLimit('msg-1'));

    act(() => result.current.notice.onEnterManually());

    expect(enterManually).toHaveBeenCalledTimes(1);
    expect(result.current.notice.open).toBe(false);
  });

  it('closes on Keep note without touching the composer again', () => {
    const { result, placeNote, enterManually } = setup({ placed: true });
    act(() => result.current.onDailyLimit('msg-1'));

    act(() => result.current.notice.onOpenChange(false));

    expect(placeNote).toHaveBeenCalledTimes(1);
    expect(enterManually).not.toHaveBeenCalled();
    expect(result.current.notice.open).toBe(false);
  });
});
