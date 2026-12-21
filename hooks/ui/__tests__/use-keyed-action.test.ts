// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useKeyedAction } from '../use-async-action';

type Action = 'next' | 'skip';

function deferred() {
  let resolve: () => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useKeyedAction', () => {
  it('refuses a second action in the same tick, whatever its key', async () => {
    const { result } = renderHook(() => useKeyedAction<Action>());
    const gate = deferred();
    const first = vi.fn(() => gate.promise);
    const second = vi.fn(async () => {});
    const third = vi.fn(async () => {});

    let runs: Promise<boolean>[] = [];
    act(() => {
      runs = [
        result.current.run('next', first),
        result.current.run('next', second),
        result.current.run('skip', third),
      ];
    });

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(third).not.toHaveBeenCalled();
    expect(await runs[1]).toBe(false);
    expect(await runs[2]).toBe(false);
    expect(result.current.pendingKey).toBe('next');

    await act(async () => {
      gate.resolve();
      await runs[0];
    });
    expect(result.current.pendingKey).toBeNull();
  });
});
