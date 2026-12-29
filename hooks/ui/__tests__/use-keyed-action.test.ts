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
  it('marks only the started key pending and locks the group until it settles', async () => {
    const { result } = renderHook(() => useKeyedAction<Action>());
    expect(result.current.pendingKey).toBeNull();
    expect(result.current.isLocked).toBe(false);

    const gate = deferred();
    let run!: Promise<boolean>;
    act(() => {
      run = result.current.run('skip', () => gate.promise);
    });

    expect(result.current.pendingKey).toBe('skip');
    expect(result.current.isLocked).toBe(true);

    await act(async () => {
      gate.resolve();
      await run;
    });

    expect(await run).toBe(true);
    expect(result.current.pendingKey).toBeNull();
    expect(result.current.isLocked).toBe(false);
  });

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

  it('releases the lock when the action throws and passes the error on', async () => {
    const { result } = renderHook(() => useKeyedAction<Action>());
    const gate = deferred();
    let run!: Promise<boolean>;
    act(() => {
      run = result.current.run('next', () => gate.promise);
    });

    await act(async () => {
      gate.reject(new Error('offline'));
      await expect(run).rejects.toThrow('offline');
    });

    expect(result.current.pendingKey).toBeNull();
    const retry = vi.fn(async () => {});
    await act(async () => {
      expect(await result.current.run('skip', retry)).toBe(true);
    });
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
