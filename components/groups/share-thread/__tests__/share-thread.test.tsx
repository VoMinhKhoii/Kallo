// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SharedMealEntry } from '@/lib/domain/social/feed/meal-feed';

const { useShareThread } = vi.hoisted(() => ({ useShareThread: vi.fn() }));

vi.mock('@/hooks/social/circle/use-share-thread', () => ({ useShareThread }));
// The post, the thread and the composer are covered by their own suites; here
// they stand in so this one is about the page's three states, its way back,
// and who the composer is addressed to.
vi.mock('@/components/groups/feed/feed-entry', () => ({
  FeedEntry: ({ entry }: { entry: SharedMealEntry }) => (
    <div data-testid="feed-entry">{entry.meal.rawInput}</div>
  ),
}));
vi.mock('@/components/groups/share-thread/share-replies', () => ({
  ShareReplies: ({ replies }: { replies: SharedMealEntry['replies'] }) => (
    <div data-testid="share-replies">{replies.length}</div>
  ),
}));
vi.mock('@/components/groups/share-thread/reply-composer', () => ({
  ReplyComposer: ({ authorName }: { authorName?: string }) => (
    <div data-testid="reply-composer">{authorName ?? 'no-author-name'}</div>
  ),
}));

import {
  SHARE_ID,
  sharedMealEntryFixture,
  shareReplyFixture,
} from '@/components/groups/__tests__/fixtures';
import { ShareThread } from '@/components/groups/share-thread/share-thread';

function state(overrides: Record<string, unknown>) {
  useShareThread.mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...overrides,
  });
}

describe('ShareThread', () => {
  beforeEach(() => useShareThread.mockReset());

  it('shows the feed skeleton while the post loads', () => {
    state({ isPending: true });

    render(<ShareThread shareId={SHARE_ID} />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByTestId('feed-entry')).not.toBeInTheDocument();
  });

  it('offers a retry when the read fails', () => {
    state({ isError: true });

    render(<ShareThread shareId={SHARE_ID} />);

    // CircleError, not the gone state: a failed fetch must never read as
    // "this post is deleted".
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('gone')).not.toBeInTheDocument();
  });

  it('keeps the same composer mounted when refreshing a readable post fails', () => {
    const data = { entry: sharedMealEntryFixture() };
    state({ data });
    const { rerender } = render(<ShareThread shareId={SHARE_ID} />);
    const composer = screen.getByTestId('reply-composer');
    state({ data, isError: true, error: new Error('offline') });
    rerender(<ShareThread shareId={SHARE_ID} />);
    expect(screen.getByTestId('reply-composer')).toBe(composer);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('feed-entry')).toBeInTheDocument();
    rerender(<ShareThread shareId="a-different-thread" />);
    expect(screen.getByTestId('reply-composer')).not.toBe(composer);
  });

  it('keeps the retry visible while a first read retries', () => {
    state({ isPending: true, isFetching: true, errorUpdateCount: 1 });
    render(<ShareThread shareId={SHARE_ID} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('renders the post and its thread, addressed to the author', () => {
    state({
      data: {
        entry: sharedMealEntryFixture({ replies: [shareReplyFixture()] }),
      },
    });

    render(<ShareThread shareId={SHARE_ID} />);

    expect(screen.getByTestId('feed-entry')).toHaveTextContent('bún chả');
    expect(screen.getByTestId('share-replies')).toHaveTextContent('1');
    expect(screen.getByTestId('reply-composer')).toHaveTextContent('Phở Fan');
  });

  it('hands the post, the thread and the composer to one column', () => {
    // The order and the ownership, not the class string: the page puts all
    // three in one column and leaves the spacing to it. How that column is
    // styled is a visual decision the test should not freeze — this suite had
    // to be rewritten once already because the classes moved.
    state({
      data: {
        entry: sharedMealEntryFixture({ replies: [shareReplyFixture()] }),
      },
    });

    const { container } = render(<ShareThread shareId={SHARE_ID} />);

    const column = screen.getByTestId('feed-entry').parentElement;
    expect(column).toContainElement(screen.getByTestId('share-replies'));
    expect(column).toContainElement(screen.getByTestId('reply-composer'));
    // No wrapper between them: the column owns the gaps.
    expect(screen.getByTestId('share-replies').parentElement).toBe(column);
    expect(container.querySelector('.mt-3')).toBeNull();
  });

  it('puts the reply field between the post and the conversation', () => {
    // Threads web order: post, field, replies (or the empty state). The field
    // used to trail the thread, pinned to the foot of a mostly empty page.
    state({
      data: {
        entry: sharedMealEntryFixture({ replies: [shareReplyFixture()] }),
      },
    });

    render(<ShareThread shareId={SHARE_ID} />);

    const column = screen.getByTestId('feed-entry').parentElement;
    expect(
      Array.from(column?.children ?? []).map((el) =>
        el.getAttribute('data-testid')
      )
    ).toEqual(['feed-entry', 'reply-composer', 'share-replies']);
  });

  it('never asks how many replies there are', () => {
    // Emptiness is `ShareReplies`' own question. The page rendered it in both
    // arms of a ternary, which put one predicate in two files kept in sync by
    // comments — so the same tree has to come out either way.
    state({ data: { entry: sharedMealEntryFixture({ replies: [] }) } });

    render(<ShareThread shareId={SHARE_ID} />);

    const column = screen.getByTestId('feed-entry').parentElement;
    expect(column).toContainElement(screen.getByTestId('share-replies'));
    expect(column).toContainElement(screen.getByTestId('reply-composer'));
  });

  it('names nobody on your own post — the composer must not address you', () => {
    state({ data: { entry: sharedMealEntryFixture({ isSelf: true }) } });

    render(<ShareThread shareId={SHARE_ID} />);

    expect(screen.getByTestId('reply-composer')).toHaveTextContent(
      'no-author-name'
    );
  });

  it('states plainly that a share which is gone is gone', () => {
    // `null` data, not an error: deleted and never-yours-to-see are the same
    // answer, and both are a destination rather than a failure.
    state({ data: null });

    render(<ShareThread shareId={SHARE_ID} />);

    expect(screen.getByText('gone')).toBeInTheDocument();
    expect(screen.getByText('goneBody')).toBeInTheDocument();
    expect(screen.queryByTestId('feed-entry')).not.toBeInTheDocument();
  });

  it('always keeps a labelled way back to the Circle', () => {
    state({ data: null });

    render(<ShareThread shareId={SHARE_ID} />);

    const back = screen.getByRole('link', { name: 'back' });
    expect(back).toHaveAttribute('href', '/circle');
  });
});
