// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StagedEntriesApi } from '@/hooks/meals/relog/use-staged-entries';
import type { MealInputHandle } from '@/lib/domain/logging/meal-input-handle';

vi.mock('@/lib/actions/meals/relog/stage-relog-analysis', () => ({
  stageRelogAnalysisAction: vi.fn(),
}));

const { useRelogSubmit } = await import('@/hooks/meals/relog/use-relog-submit');

function setup(initialText: string) {
  let text = initialText;
  const input = {
    getText: () => text,
    setText: vi.fn((next: string) => {
      text = next;
    }),
  } as unknown as MealInputHandle;
  const staged = {
    entries: [],
    restore: vi.fn(),
  } as unknown as StagedEntriesApi;
  const { result } = renderHook(() =>
    useRelogSubmit({
      userId: 'user-1',
      closePicker: vi.fn(),
      staged,
      selectedDate: '2026-12-15',
      scrollToBottom: vi.fn(),
      inputRef: { current: input },
      setMessages: vi.fn(),
      handleSubmit: vi.fn(),
      enabled: true,
    })
  );
  const type = (next: string) => {
    text = next;
  };
  return { result, text: () => text, type };
}

describe('useRelogSubmit — placeNote', () => {
  it('puts the exact note into an empty composer', () => {
    const run = setup('');
    let placed = false;
    act(() => {
      placed = run.result.current.placeNote('chicken and rice, 1 egg');
    });
    expect(placed).toBe(true);
    expect(run.text()).toBe('chicken and rice, 1 egg');
  });

  it('never overwrites newer typing', () => {
    const run = setup('banh mi');
    let placed = true;
    act(() => {
      placed = run.result.current.placeNote('chicken and rice, 1 egg');
    });
    expect(placed).toBe(false);
    expect(run.text()).toBe('banh mi');
  });

  it('counts a composer that already holds the note as placed', () => {
    const run = setup('chicken and rice, 1 egg');
    let placed = false;
    act(() => {
      placed = run.result.current.placeNote('chicken and rice, 1 egg');
    });
    expect(placed).toBe(true);
    expect(run.text()).toBe('chicken and rice, 1 egg');
  });
});

describe('useRelogSubmit — a repeated consent refusal', () => {
  it('hands the exact note back to an empty composer', () => {
    const run = setup('');
    act(() => {
      const finish = run.result.current.startSubmission('2 eggs, toast', []);
      expect(run.text()).toBe('');
      finish('consentRefused');
    });
    expect(run.text()).toBe('2 eggs, toast');
  });

  it('never replaces what was typed since', () => {
    const run = setup('');
    act(() => {
      const finish = run.result.current.startSubmission('2 eggs, toast', []);
      run.type('banh mi');
      finish('consentRefused');
    });
    expect(run.text()).toBe('banh mi');
  });
});
