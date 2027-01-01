// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/core/errors/client';

const { mockCreateShareReply, mockToastError } = vi.hoisted(() => ({
  mockCreateShareReply: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations:
    () => (key: string, values?: Record<string, string | number>) => {
      if (key === 'replyTo') return `Reply to ${values?.name}…`;
      if (key === 'replyPlaceholder') return 'Reply…';
      if (key === 'replyCount') return `${values?.count} / ${values?.max}`;
      return key;
    },
}));
vi.mock('sonner', () => ({ toast: { error: mockToastError } }));
vi.mock('@/components/shared/profile-avatar', () => ({
  ProfileAvatar: () => null,
}));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: null }),
}));
vi.mock('@/lib/domain/social/circle-client', () => ({
  createShareReply: mockCreateShareReply,
}));

import { SHARE_ID } from '@/components/groups/__tests__/fixtures';
import { ReplyComposer } from '@/components/groups/share-thread/reply-composer';

const REPLY_ID_1 = 'b1ffcd00-ad1c-4ff9-8c7e-7ccace491b22';
const REPLY_ID_2 = 'c2aade11-be2d-4aa0-8d8f-8ddbdf502c33';

function savedReply(body: string) {
  return {
    id: REPLY_ID_1,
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
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function renderComposer(authorName?: string) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <ReplyComposer authorName={authorName} shareId={SHARE_ID} />
    </QueryClientProvider>
  );
}

function field() {
  return screen.getByRole('textbox');
}

function sendButton() {
  return screen.getByRole('button', { name: 'send' });
}

function type(value: string) {
  fireEvent.change(field(), { target: { value } });
}

function sentBodies() {
  return mockCreateShareReply.mock.calls.map(([input]) => input.body);
}

describe('ReplyComposer', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', {
      randomUUID: vi
        .fn()
        .mockReturnValueOnce(REPLY_ID_1)
        .mockReturnValueOnce(REPLY_ID_2),
    });
    mockCreateShareReply.mockImplementation(({ body }) =>
      Promise.resolve(savedReply(body))
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps the last line and counter in view during a focused resize without moving a mid-draft selection', () => {
    let resize!: () => void;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect = disconnect;
      }
    );
    const view = renderComposer();
    const editor = field() as HTMLTextAreaElement;
    const reveal = vi.fn();
    Object.defineProperty(editor.form, 'scrollIntoView', { value: reveal });
    Object.defineProperty(editor, 'scrollHeight', { value: 640 });
    resize();
    expect(reveal).not.toHaveBeenCalled();
    editor.focus();
    type('a'.repeat(501));
    editor.setSelectionRange(501, 501);
    resize();
    expect(reveal).toHaveBeenCalledWith({ block: 'nearest' });
    expect(editor.scrollTop).toBe(640);
    editor.setSelectionRange(2, 5);
    editor.scrollTop = 10;
    resize();
    expect(editor.scrollTop).toBe(10);
    view.unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it.each([null, 'More', 'Thanks'])(
    'clears only the submitted reply, next draft %s',
    async (next) => {
      const gate = deferred<ReturnType<typeof savedReply>>();
      mockCreateShareReply.mockReturnValueOnce(gate.promise);
      renderComposer();

      type('Thanks');
      await act(async () => fireEvent.click(sendButton()));
      expect(mockCreateShareReply).toHaveBeenCalledWith({
        shareId: SHARE_ID,
        replyId: REPLY_ID_1,
        body: 'Thanks',
      });
      if (next !== null) {
        type('');
        type(next);
      }
      await act(async () => gate.resolve(savedReply('Thanks')));

      expect(field()).toHaveValue(next ?? '');
    }
  );

  it('opens addressed to the post author, with no toggle', () => {
    renderComposer('Minh');

    expect(screen.getByPlaceholderText('Reply to Minh…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'send' })).toBeNull();
  });

  it('drops the name on your own post', () => {
    renderComposer();

    expect(screen.getByPlaceholderText('Reply…')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Reply to/)).toBeNull();
  });

  it('keeps the send button outside the pill', async () => {
    const { container } = renderComposer('Minh');
    const pill = container.querySelector('[data-testid="reply-pill"]');
    expect(pill).not.toBeNull();

    await userEvent.type(field(), 'ngon');

    expect(pill).not.toContainElement(sendButton());
    expect(sendButton().closest('form')).toBe(pill?.closest('form'));
  });

  it.each([
    [449, null, false],
    [450, '450 / 500', false],
    [499, '499 / 500', false],
    [500, '500 / 500', false],
    [501, '501 / 500', true],
  ])('counts a %i character reply', (length, counter, over) => {
    renderComposer();

    type(` ${'a'.repeat(length)}\n`);

    const shown = screen.queryByTestId('reply-counter');
    if (counter === null) {
      expect(shown).toBeNull();
    } else {
      expect(shown).toHaveTextContent(counter);
      expect(shown).toHaveClass(
        over ? 'text-kallo-error' : 'text-kallo-text-muted'
      );
    }
    expect(sendButton()).toHaveProperty('disabled', over);
    if (over) {
      expect(field()).toHaveAttribute('aria-invalid', 'true');
    } else {
      expect(field()).not.toHaveAttribute('aria-invalid');
    }
  });

  it('sends with the solid arrow', () => {
    renderComposer();
    type('Ngon quá');
    const icon = sendButton().querySelector('svg');
    expect(icon).toHaveAttribute('fill', 'currentColor');
    expect(icon).toHaveClass('size-icon-primary');
  });

  it('refuses an over-limit reply from the button and the keyboard, without a toast', () => {
    renderComposer();
    type('a'.repeat(501));

    fireEvent.click(sendButton());
    fireEvent.submit(field().closest('form') as HTMLFormElement);
    fireEvent.keyDown(field(), { key: 'Enter' });

    expect(mockCreateShareReply).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
    expect(field()).toHaveValue('a'.repeat(501));

    type('a'.repeat(500));
    expect(sendButton()).toBeEnabled();
  });

  it('sends on Enter and keeps line breaks in the posted reply', async () => {
    renderComposer();
    type('Một\nhai');

    await act(async () => {
      fireEvent.keyDown(field(), { key: 'Enter' });
    });

    expect(sentBodies()).toEqual(['Một\nhai']);
    expect(field()).toHaveValue('');
  });

  it.each([
    ['Shift+Enter', { key: 'Enter', shiftKey: true }],
    ['an IME commit', { key: 'Enter', isComposing: true }],
    ['a 229 key', { key: 'Enter', keyCode: 229 }],
  ])('leaves %s to the field', (_label, init) => {
    renderComposer();
    type('Ngon');

    const notCancelled = fireEvent.keyDown(field(), init);

    expect(notCancelled).toBe(true);
    expect(mockCreateShareReply).not.toHaveBeenCalled();
  });

  it('lets Enter add a line on a touch screen', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: query === '(pointer: coarse)' }))
    );
    renderComposer();
    type('Ngon');

    const notCancelled = fireEvent.keyDown(field(), { key: 'Enter' });

    expect(notCancelled).toBe(true);
    expect(mockCreateShareReply).not.toHaveBeenCalled();
    expect(sendButton()).toBeVisible();
  });

  it('keeps focus in the field when Send is pressed', () => {
    renderComposer();
    type('Ngon');
    field().focus();

    const notCancelled = fireEvent.mouseDown(sendButton());

    expect(notCancelled).toBe(false);
    expect(field()).toHaveFocus();
  });

  it('leaves Send to take focus when the field is not focused', () => {
    renderComposer();
    type('Ngon');
    sendButton().focus();

    expect(fireEvent.mouseDown(sendButton())).toBe(true);
  });

  it('shows progress only on Send and sends once for a double tap', async () => {
    const gate = deferred<ReturnType<typeof savedReply>>();
    mockCreateShareReply.mockReturnValueOnce(gate.promise);
    renderComposer();
    type('Ngon');

    await act(async () => {
      fireEvent.click(sendButton());
      fireEvent.click(sendButton());
      fireEvent.keyDown(field(), { key: 'Enter' });
    });

    expect(mockCreateShareReply).toHaveBeenCalledTimes(1);
    expect(sendButton()).toHaveAttribute('aria-busy', 'true');
    expect(sendButton()).toBeDisabled();
    expect(field()).toBeEnabled();

    await act(async () => gate.resolve(savedReply('Ngon')));
    expect(field()).toHaveValue('');
    expect(field()).toHaveFocus();
  });

  it('keeps an unconfirmed reply with a note, and retries it under the same id', async () => {
    mockCreateShareReply.mockRejectedValueOnce(
      new TypeError('Failed to fetch')
    );
    renderComposer();
    type('Ngon quá');

    await act(async () => fireEvent.click(sendButton()));

    expect(field()).toHaveValue('Ngon quá');
    expect(screen.getByText('replyUnconfirmed')).toHaveClass(
      'text-kallo-error'
    );
    expect(mockToastError).toHaveBeenCalledTimes(1);

    fireEvent.select(field());
    await act(async () => fireEvent.click(sendButton()));

    expect(
      mockCreateShareReply.mock.calls.map(([input]) => input.replyId)
    ).toEqual([REPLY_ID_1, REPLY_ID_1]);
    expect(screen.queryByText('replyUnconfirmed')).toBeNull();
    expect(field()).toHaveValue('');
  });

  it('keeps the counter next to the text when a long reply is unconfirmed', async () => {
    mockCreateShareReply.mockRejectedValueOnce(new TypeError('offline'));
    renderComposer();
    type('a'.repeat(480));
    await act(async () => fireEvent.click(sendButton()));

    const counter = screen.getByTestId('reply-counter');
    const note = screen.getByText('replyUnconfirmed');
    expect(counter).toHaveTextContent('480 / 500');
    expect(counter.nextElementSibling).toBe(note);
    expect(field()).toHaveAttribute(
      'aria-describedby',
      `${counter.id} ${note.id}`
    );
    expect(sendButton()).toBeEnabled();
  });

  it('drops the note once the draft is edited, and sends the edit as new', async () => {
    mockCreateShareReply.mockRejectedValueOnce(
      new TypeError('Failed to fetch')
    );
    renderComposer();
    type('Ngon');
    await act(async () => fireEvent.click(sendButton()));

    type('Ngon quá');
    expect(screen.queryByText('replyUnconfirmed')).toBeNull();
    await act(async () => fireEvent.click(sendButton()));

    expect(
      mockCreateShareReply.mock.calls.map(([input]) => input.replyId)
    ).toEqual([REPLY_ID_1, REPLY_ID_2]);
  });

  it('shows no note for a definitive refusal', async () => {
    mockCreateShareReply.mockRejectedValueOnce(
      new ApiError('RATE_LIMITED', 429, true)
    );
    renderComposer();
    type('Ngon');

    await act(async () => fireEvent.click(sendButton()));

    expect(field()).toHaveValue('Ngon');
    expect(screen.queryByText('replyUnconfirmed')).toBeNull();
    expect(mockToastError).toHaveBeenCalledWith('replyError');
  });
});
