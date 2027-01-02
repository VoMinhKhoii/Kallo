// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { useRemoveGroupMember } from '@/hooks/social/circle/use-chat-groups';
import { useGroupLink } from '@/hooks/social/circle/use-invites';
import { shareThreadKeys } from '@/lib/domain/social/query-keys';

const { read, remove } = vi.hoisted(() => ({
  read: vi.fn(),
  remove: vi.fn(),
}));
vi.mock('@/lib/api/client-fetch', () => ({ request: read, postJson: vi.fn() }));
vi.mock('@/lib/domain/social/chat/client', () => ({
  removeGroupMember: remove,
}));

const live = {
  link: { code: '4hjt8rvn3c', expiresAt: '2030-05-23T12:00:00Z' },
};

function useOwnerPanel() {
  return {
    link: useGroupLink('lunch').state.data,
    removal: useRemoveGroupMember('lunch'),
  };
}

function panel(client = new QueryClient()) {
  return renderHook(useOwnerPanel, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

it('drops the link the moment a removal succeeds, before the refetch answers', async () => {
  read.mockResolvedValueOnce(live).mockReturnValue(new Promise(() => {}));
  remove.mockResolvedValue({ removed: true });
  const client = new QueryClient();
  const post = shareThreadKeys.detail('post');
  client.setQueryData(post, 'visible');
  const { result } = panel(client);
  await waitFor(() => expect(result.current.link).toEqual(live));
  await act(() => result.current.removal.mutateAsync('cedar'));
  await waitFor(() => expect(result.current.link).toEqual({ link: null }));
  expect(read).toHaveBeenCalledTimes(2);
  expect(client.getQueryState(post)?.isInvalidated).toBe(true);
});

it('reads the link again when the removal may or may not have landed', async () => {
  read.mockReset();
  read.mockResolvedValueOnce(live).mockResolvedValueOnce({ link: null });
  remove.mockRejectedValue(new Error('timeout'));
  const { result } = panel();
  await waitFor(() => expect(result.current.link).toEqual(live));
  await act(() =>
    result.current.removal.mutateAsync('cedar').catch(() => undefined)
  );
  await waitFor(() => expect(result.current.link).toEqual({ link: null }));
});
