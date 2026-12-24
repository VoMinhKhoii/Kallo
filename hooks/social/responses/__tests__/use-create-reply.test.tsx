// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';

const { mockCreateShareReply, mockToastError } = vi.hoisted(() => ({
  mockCreateShareReply: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('sonner', () => ({ toast: { error: mockToastError } }));
vi.mock('@/lib/domain/social/circle-client', () => ({
  createShareReply: mockCreateShareReply,
}));

import { useCreateReply } from '@/hooks/social/responses/use-create-reply';

const SHARE_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const REPLY_ID_1 = 'b1ffcd00-ad1c-4ff9-8c7e-7ccace491b22';
const REPLY_ID_2 = 'c2aade11-be2d-4aa0-8d8f-8ddbdf502c33';
const REPLY_ID_3 = 'd3bbef22-cf3e-4bb1-9e0f-9eeceb613d44';

function reply(id: string, body = 'Ngon quá') {
  return {
    id,
    author: {
      userId: SHARE_ID,
      handle: 'pho-fan',
      displayName: null,
      avatarSeed: null,
      avatarUrl: null,
    },
    isSelf: true,
    body,
    createdAt: '2026-07-18T00:00:00.000Z',
  };
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderReplyHook(client = new QueryClient()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCreateReply(SHARE_ID), { wrapper });
}

function sentIds() {
  return mockCreateShareReply.mock.calls.map(([input]) => input.replyId);
}

describe('useCreateReply', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', {
      randomUUID: vi
        .fn()
        .mockReturnValueOnce(REPLY_ID_1)
        .mockReturnValueOnce(REPLY_ID_2)
        .mockReturnValueOnce(REPLY_ID_3),
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('retries an unchanged draft under its original id after an unconfirmed send', async () => {
    mockCreateShareReply
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(reply(REPLY_ID_1));
    const { result } = renderReplyHook();

    act(() => result.current.setBody('  Ngon quá  '));
    await act(() => result.current.send());

    expect(result.current.body).toBe('  Ngon quá  ');
    expect(result.current.unconfirmed).toBe(true);
    expect(mockToastError).toHaveBeenCalledTimes(1);
    expect(mockToastError).toHaveBeenCalledWith('replyError');

    act(() => result.current.setBody('  Ngon quá  '));
    await act(() => result.current.send());

    expect(sentIds()).toEqual([REPLY_ID_1, REPLY_ID_1]);
    expect(mockCreateShareReply).toHaveBeenLastCalledWith({
      shareId: SHARE_ID,
      replyId: REPLY_ID_1,
      body: 'Ngon quá',
    });
    expect(result.current.body).toBe('');
    expect(result.current.unconfirmed).toBe(false);
  });

  it('treats an edited draft as a new attempt and drops the unconfirmed note', async () => {
    mockCreateShareReply
      .mockRejectedValueOnce(new ApiError('UNKNOWN', 500, false))
      .mockResolvedValueOnce(reply(REPLY_ID_2));
    const { result } = renderReplyHook();

    act(() => result.current.setBody('Ngon'));
    await act(() => result.current.send());
    expect(result.current.unconfirmed).toBe(true);

    act(() => result.current.setBody('Ngon!'));
    expect(result.current.unconfirmed).toBe(false);
    await act(() => result.current.send());

    expect(sentIds()).toEqual([REPLY_ID_1, REPLY_ID_2]);
  });

  it('gives an identical message after a success its own id', async () => {
    mockCreateShareReply
      .mockResolvedValueOnce(reply(REPLY_ID_1))
      .mockResolvedValueOnce(reply(REPLY_ID_2));
    const { result } = renderReplyHook();

    act(() => result.current.setBody('Ngon quá'));
    await act(() => result.current.send());
    act(() => result.current.setBody('Ngon quá'));
    await act(() => result.current.send());

    expect(sentIds()).toEqual([REPLY_ID_1, REPLY_ID_2]);
  });

  it('keeps the draft without the unconfirmed note on a definitive refusal', async () => {
    mockCreateShareReply.mockRejectedValueOnce(
      new ApiError('UNPROCESSABLE', 422, false)
    );
    const { result } = renderReplyHook();

    act(() => result.current.setBody('Ngon quá'));
    await act(() => result.current.send());

    expect(result.current.body).toBe('Ngon quá');
    expect(result.current.unconfirmed).toBe(false);
    expect(mockToastError).toHaveBeenCalledTimes(1);
  });

  it('sends one request for fast duplicate sends', async () => {
    const gate = deferred<ReturnType<typeof reply>>();
    mockCreateShareReply.mockReturnValueOnce(gate.promise);
    const { result } = renderReplyHook();

    act(() => result.current.setBody('Ngon quá'));
    let first!: Promise<boolean>;
    let second!: Promise<boolean>;
    act(() => {
      first = result.current.send();
      second = result.current.send();
    });
    expect(result.current.pending).toBe(true);

    await act(async () => {
      gate.resolve(reply(REPLY_ID_1));
      await first;
    });

    expect(await second).toBe(false);
    expect(mockCreateShareReply).toHaveBeenCalledTimes(1);
    expect(result.current.pending).toBe(false);
  });

  it('never erases or flags typing that arrived while a send was pending', async () => {
    const success = deferred<ReturnType<typeof reply>>();
    const failure = deferred<ReturnType<typeof reply>>();
    mockCreateShareReply
      .mockReturnValueOnce(success.promise)
      .mockReturnValueOnce(failure.promise);
    const { result } = renderReplyHook();

    act(() => result.current.setBody('Một'));
    let sending!: Promise<boolean>;
    act(() => {
      sending = result.current.send();
    });
    act(() => result.current.setBody('Một nữa'));
    await act(async () => {
      success.resolve(reply(REPLY_ID_1, 'Một'));
      await sending;
    });
    expect(result.current.body).toBe('Một nữa');

    act(() => {
      sending = result.current.send();
    });
    act(() => result.current.setBody('Một nữa thôi'));
    await act(async () => {
      failure.reject(new TypeError('Failed to fetch'));
      await sending;
    });

    expect(result.current.body).toBe('Một nữa thôi');
    expect(result.current.unconfirmed).toBe(false);
    expect(sentIds()).toEqual([REPLY_ID_1, REPLY_ID_2]);
  });

  it.each([
    ['empty', '', false],
    ['blank', '   ', false],
    ['499', 'a'.repeat(499), true],
    ['500', 'a'.repeat(500), true],
    ['500 after trimming', `  ${'a'.repeat(500)}\n`, true],
    ['501', 'a'.repeat(501), false],
  ])('sends a %s draft only when it fits', async (_label, body, sends) => {
    mockCreateShareReply.mockResolvedValue(reply(REPLY_ID_1));
    const { result } = renderReplyHook();

    act(() => result.current.setBody(body));
    await act(() => result.current.send());

    expect(mockCreateShareReply).toHaveBeenCalledTimes(sends ? 1 : 0);
  });

  it('keeps the optimistic cache bounded to the newest 12 replies', async () => {
    mockCreateShareReply.mockResolvedValueOnce(reply(REPLY_ID_1));
    const client = new QueryClient();
    const queryKey = ['chat-groups', SHARE_ID, 'feed'];
    client.setQueryData(queryKey, {
      pages: [
        {
          entries: [
            {
              meal: { shareId: SHARE_ID },
              replies: Array.from({ length: 12 }, (_, index) =>
                reply(`reply-${index}`)
              ),
              repliesTotal: 20,
            },
          ],
        },
      ],
    });
    const { result } = renderReplyHook(client);

    act(() => result.current.setBody('Mới nhất'));
    await act(() => result.current.send());

    const cached = client.getQueryData<{
      pages: Array<{
        entries: Array<{ replies: unknown[]; repliesTotal: number }>;
      }>;
    }>(queryKey);
    expect(cached?.pages[0]?.entries[0]?.replies).toHaveLength(12);
    expect(cached?.pages[0]?.entries[0]?.repliesTotal).toBe(21);
  });
});
