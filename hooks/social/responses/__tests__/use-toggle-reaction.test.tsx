// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useToggleReaction } from '@/hooks/social/responses/use-toggle-reaction';
import { toggleShareReaction } from '@/lib/domain/social/circle-client';

vi.mock('@/lib/domain/social/circle-client', () => ({
  toggleShareReaction: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

function entry(shareId: string, count = 2, mine = false) {
  return {
    meal: { shareId },
    reactions: { mine, count },
    replies: [] as string[],
  };
}

const key = ['friends-thread-feed'];
const thread = ['share-thread', 'oats'];

function start() {
  const client = new QueryClient();
  client.setQueryData(key, {
    pages: [{ entries: [entry('oats'), entry('rice')] }],
  });
  client.setQueryData(thread, { entry: entry('oats', 5, true) });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({ first: useToggleReaction(), second: useToggleReaction() }),
    { wrapper }
  );
  const pending =
    Promise.withResolvers<Awaited<ReturnType<typeof toggleShareReaction>>>();
  const called = Promise.withResolvers<void>();
  vi.mocked(toggleShareReaction).mockImplementationOnce(() => {
    called.resolve();
    return pending.promise;
  });
  const failed = result.current.first
    .mutateAsync('oats')
    .catch((error: Error) => error);
  return {
    client,
    result,
    called: called.promise,
    fail: async () => {
      pending.reject(new Error('offline'));
      expect(await failed).toBeInstanceOf(Error);
    },
  };
}

describe('useToggleReaction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rolls back only the failed reaction in each view and keeps newer replies, likes and pages', async () => {
    const { client, result, called, fail } = start();
    await act(async () => {
      await called;
      expect(client.getQueryData(thread)).toEqual({ entry: entry('oats', 4) });
      vi.mocked(toggleShareReaction).mockResolvedValueOnce({
        reacted: true,
        count: 3,
      });
      await result.current.second.mutateAsync('rice');
      const updated = client.getQueryData<{ pages: unknown[] }>(key);
      expect(updated?.pages).toEqual([
        { entries: [entry('oats', 3, true), entry('rice', 3, true)] },
      ]);
      client.setQueryData(thread, {
        entry: { ...entry('oats', 4), replies: ['new'] },
      });
      client.setQueryData(key, {
        pages: [...(updated?.pages ?? []), { entries: [entry('soup')] }],
      });
      await fail();
    });
    expect(client.getQueryData(thread)).toEqual({
      entry: { ...entry('oats', 5, true), replies: ['new'] },
    });
    expect(client.getQueryData(key)).toEqual({
      pages: [
        { entries: [entry('oats'), entry('rice', 3, true)] },
        { entries: [entry('soup')] },
      ],
    });
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it('leaves a newer reaction count alone and never restores an unavailable thread', async () => {
    const { client, called, fail } = start();
    await act(async () => {
      await called;
      client.setQueryData(thread, null);
      client.setQueryData(key, [entry('oats', 9, true)]);
      await fail();
    });
    expect(client.getQueryData(thread)).toBeNull();
    expect(client.getQueryData(key)).toEqual([entry('oats', 9, true)]);
  });
});
