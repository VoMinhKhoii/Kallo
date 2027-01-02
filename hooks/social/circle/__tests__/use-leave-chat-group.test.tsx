// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { leaveGroup } from '@/lib/domain/social/chat/client';
import {
  chatGroupsKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';
import { useLeaveChatGroup } from '../use-chat-groups';
vi.mock('@/lib/domain/social/chat/client', () => ({ leaveGroup: vi.fn() }));
it('evicts an opened post and the group only after a successful transfer', async () => {
  const client = new QueryClient();
  const post = shareThreadKeys.detail('post');
  const feed = chatGroupsKeys.feed('lunch');
  const other = chatGroupsKeys.feed('other');
  const list = chatGroupsKeys.list(0);
  for (const key of [post, feed, other]) client.setQueryData(key, 'visible');
  client.setQueryData(list, []);
  const { result } = renderHook(useLeaveChatGroup, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  const leave = () =>
    result.current.mutateAsync({ groupId: 'lunch', newOwnerUserId: 'pine' });
  vi.mocked(leaveGroup).mockRejectedValueOnce(new Error('member left'));
  await act(async () => {
    await expect(leave()).rejects.toThrow('member left');
  });
  expect(client.getQueryData(post)).toBe('visible');
  expect(client.getQueryData(feed)).toBe('visible');
  for (const key of [post, list])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  await act(async () => {
    await leave();
  });
  expect(leaveGroup).toHaveBeenCalledWith('lunch', 'pine');
  expect(client.getQueryData(post)).toBeUndefined();
  expect(client.getQueryData(feed)).toBeUndefined();
  expect(client.getQueryData(other)).toBe('visible');
});
