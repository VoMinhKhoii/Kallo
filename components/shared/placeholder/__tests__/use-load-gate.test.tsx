// @vitest-environment jsdom
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoadSwap } from '../load-swap';
import { useLoadGate } from '../use-load-gate';

function Day({ day }: { day?: string }) {
  const { shown } = useLoadGate(day);
  return <p>{shown ?? 'placeholder'}</p>;
}

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const swap = (loaded?: string) => (
  <LoadSwap placeholder={<i>placeholder</i>}>{loaded}</LoadSwap>
);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useLoadGate', () => {
  it('goes straight to the content when it arrives within 0.4 s', () => {
    const { rerender } = render(swap());
    pass(390);
    rerender(swap('Monday'));
    expect(screen.getByText('Monday')).toBeInTheDocument();
  });

  it('keeps a placeholder that has shown for at least 0.4 s', () => {
    const { rerender } = render(swap());
    pass(400);
    pass(50);
    rerender(swap('Monday'));
    expect(screen.queryByText('Monday')).toBeNull();
    pass(340);
    expect(screen.queryByText('Monday')).toBeNull();
    pass(20);
    expect(screen.getByText('Monday')).toBeInTheDocument();
  });

  it('waits again on the next load', () => {
    const { rerender } = render(<Day day="Monday" />);
    for (const day of ['Sunday', 'Saturday']) {
      rerender(<Day />);
      pass(300);
      rerender(<Day day={day} />);
      expect(screen.getByText(day)).toBeInTheDocument();
      pass(300);
    }
  });

  it('continues marks already on screen, unless it stands alone', () => {
    const bone = document.createElement('i');
    bone.className = 'late-bone';
    vi.stubGlobal(
      'KeyframeEffect',
      class {
        target = bone;
      }
    );
    const pulse = { effect: new KeyframeEffect(bone, null), currentTime: 5000 };
    document.getAnimations = () => [pulse as unknown as Animation];
    const age = (alone: boolean) =>
      renderHook(() => useLoadGate(undefined, { alone })).result.current.age;
    try {
      expect(age(false)).toBe(600);
      expect(age(true)).toBe(0);
    } finally {
      Reflect.deleteProperty(document, 'getAnimations');
      vi.unstubAllGlobals();
    }
  });
});
