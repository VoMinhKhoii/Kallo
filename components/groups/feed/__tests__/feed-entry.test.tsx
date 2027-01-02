// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CircleFeedEntry } from '@/lib/actions/groups/types';
import {
  chatGroupsKeys,
  circleFeedKeys,
  friendsThreadFeedKeys,
  shareThreadKeys,
} from '@/lib/domain/social/query-keys';

const setVisibility = vi.hoisted(() => vi.fn());
vi.mock('@/lib/domain/social/circle-client', () => ({
  setMealShareVisibility: setVisibility,
}));
const { logMutate, requirePremium } = vi.hoisted(() => ({
  logMutate: vi.fn(),
  requirePremium: vi.fn(() => true),
}));

vi.mock('@/components/shared/profile-avatar', () => ({
  ProfileAvatar: () => null,
}));
vi.mock('@/hooks/social/responses/use-toggle-reaction', () => ({
  useToggleReaction: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('@/hooks/social/sharing/use-log-shared-meal', () => ({
  useLogSharedMeal: () => ({ isPending: false, mutate: logMutate }),
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ requirePremium, locked: () => true }),
}));
// The bar animates its segments in; the layout assertions below are about
// where the bar sits, not how it arrives.
vi.mock('motion/react', () => ({
  motion: {
    span: ({
      children,
      ...props
    }: React.PropsWithChildren<Record<string, unknown>>) => (
      <span {...props}>{children}</span>
    ),
  },
}));

import { FeedEntry } from '@/components/groups/feed/feed-entry';
import { ShareToCircleButton } from '@/components/logging/feed/persisted/share-buttons';
import {
  SHARE_ID,
  sharedMealEntryFixture,
  shareReplyFixture,
} from '../../__tests__/fixtures';

/** An answered, hearted post: this suite is about the figures the glyph row
 * carries, so the shared fixture's quiet defaults are the wrong starting
 * point here. */
function entryFixture(overrides: Partial<CircleFeedEntry> = {}) {
  return sharedMealEntryFixture({
    reactions: { count: 2, mine: false },
    replies: [shareReplyFixture({ body: 'That looks unreasonably good' })],
    repliesTotal: 3,
    ...overrides,
  });
}

async function pickFromMenu(
  user: ReturnType<typeof userEvent.setup>,
  name: string
) {
  await user.click(screen.getByRole('button', { name: 'more' }));
  await user.click(await screen.findByRole('menuitem', { name }));
}

describe('FeedEntry', () => {
  it('makes a private thread readable again on the next visit after resharing', async () => {
    const client = new QueryClient();
    const key = shareThreadKeys.detail(SHARE_ID);
    client.setQueryData(key, null);
    const own = entryFixture({ isSelf: true });
    const mealId = own.meal.mealId;
    setVisibility.mockResolvedValueOnce({
      mealId,
      shareId: SHARE_ID,
      visibility: 'circle',
    });
    render(
      <QueryClientProvider client={client}>
        <ShareToCircleButton
          mealId={mealId}
          share={{ shareId: SHARE_ID, visibility: 'private' }}
        />
      </QueryClientProvider>
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'share' }));
    await screen.findByRole('button', { name: 'shared' });
    const thread = await client.fetchQuery({
      queryKey: key,
      queryFn: async () => ({ entry: own }),
      staleTime: 300000,
    });
    expect(thread).toEqual({ entry: own });
    setVisibility.mockReset();
    client.clear();
  });

  it('leaves a friend’s post alone and asks before hiding my meal everywhere', async () => {
    const client = new QueryClient();
    const user = userEvent.setup();
    const mine = entryFixture({ isSelf: true });
    const theirs = entryFixture({
      meal: { ...mine.meal, shareId: 'other-id', mealId: 'another-meal' },
    });
    const page = { entries: [mine, theirs], nextCursor: 'older' };
    const group = chatGroupsKeys.feed('lunch');
    const thread = shareThreadKeys.detail(SHARE_ID);
    const friends = friendsThreadFeedKeys.all;
    const flat = circleFeedKeys.all;
    for (const key of [friends, group]) {
      client.setQueryData(key, { pages: [page], pageParams: [null] });
    }
    client.setQueryData(flat, [theirs, mine]);
    client.setQueryData(thread, { entry: mine });
    client.setQueryData(chatGroupsKeys.detail('lunch'), { members: [] });
    const { unmount } = render(
      <QueryClientProvider client={client}>
        <FeedEntry entry={theirs} />
        <FeedEntry entry={mine} />
      </QueryClientProvider>
    );
    expect(screen.queryByText('stop')).toBeNull();
    fireEvent.contextMenu(screen.getAllByText('420 kcal')[1]);
    await user.click(await screen.findByRole('menuitem', { name: 'stop' }));
    await user.click(screen.getByRole('button', { name: 'cancel' }));
    expect(setVisibility).not.toHaveBeenCalled();
    setVisibility
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        mealId: mine.meal.mealId,
        shareId: SHARE_ID,
        visibility: 'private',
      });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await user.click(screen.getAllByRole('button', { name: 'more' })[1]);
      await user.click(await screen.findByRole('menuitem', { name: 'stop' }));
      const confirm = () =>
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: 'stop',
        });
      await user.click(confirm());
      await waitFor(() => expect(error).toHaveBeenCalled());
      expect(client.getQueryData(thread)).toEqual({ entry: mine });
      expect(client.getQueryData(flat)).toEqual([theirs, mine]);
      await user.click(confirm());
      await waitFor(() => expect(client.getQueryData(thread)).toBeNull());
      expect(setVisibility).toHaveBeenCalledTimes(2);
      expect(setVisibility).toHaveBeenLastCalledWith(
        mine.meal.mealId,
        'private'
      );
      expect(client.getQueryData(flat)).toEqual([theirs]);
      for (const key of [friends, group]) {
        expect(client.getQueryData(key)).toEqual({
          pages: [{ entries: [theirs], nextCursor: 'older' }],
          pageParams: [null],
        });
      }
      expect(client.getQueryData(chatGroupsKeys.detail('lunch'))).toEqual({
        members: [],
      });
    } finally {
      error.mockRestore();
      unmount();
      client.clear();
    }
  });

  it('shows no Premium chip on a locked copy and still asks for Premium', async () => {
    requirePremium.mockReturnValueOnce(false);
    render(<FeedEntry entry={entryFixture()} />);

    expect(screen.queryByText('premium.chip')).not.toBeInTheDocument();
    await pickFromMenu(userEvent.setup(), 'logCopy');
    expect(requirePremium).toHaveBeenCalledWith('copy_split');
    expect(logMutate).not.toHaveBeenCalled();
  });

  it('reads the kcal figure as the legend row leads it — under the bar', () => {
    const { container } = render(<FeedEntry entry={entryFixture()} />);

    const kcal = screen.getByText('420 kcal');
    const protein = screen.getByText(/P:\s*38g/);
    // One row, kcal first: mobile's spaceBetween legend over four items.
    expect(kcal.parentElement).toBe(protein.parentElement);

    const bar = container.querySelector('div[aria-hidden="true"]');
    if (!bar) throw new Error('the composition bar should be drawn');
    expect(
      bar.compareDocumentPosition(kcal) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('prints whole grams and keeps the kcal on one line', () => {
    // A phone's post column is ~278px: kcal plus three one-decimal figures
    // ran past it and broke "716 kcal" in two. Mobile's MacroScale rounds.
    render(
      <FeedEntry
        entry={entryFixture({
          meal: {
            ...entryFixture().meal,
            proteinG: 5.5,
            carbohydrateG: 94.4,
            fatG: 35.1,
          },
        })}
      />
    );

    expect(screen.getByText(/P:\s*6g/)).toBeInTheDocument();
    expect(screen.getByText(/C:\s*94g/)).toBeInTheDocument();
    expect(screen.getByText(/F:\s*35g/)).toBeInTheDocument();
    expect(screen.getByText('420 kcal')).toHaveClass('whitespace-nowrap');
  });

  it('says the kcal is unmeasured without dropping the unit', () => {
    render(
      <FeedEntry
        entry={entryFixture({
          meal: { ...entryFixture().meal, caloriesKcal: null },
        })}
      />
    );

    expect(screen.getByText('— kcal')).toBeInTheDocument();
  });

  it('keeps the thread off the card — the post is the post', () => {
    render(<FeedEntry entry={entryFixture()} />);

    expect(
      screen.queryByText('That looks unreasonably good')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('localises the kcal figure the way the grams beside it are', () => {
    // The legend is one row of figures; a raw `1234` next to a formatted
    // `1.234 g` would be two number systems in one line.
    render(
      <FeedEntry
        entry={entryFixture({
          meal: { ...entryFixture().meal, caloriesKcal: 1234 },
        })}
      />
    );

    expect(screen.getByText('1,234 kcal')).toBeInTheDocument();
    expect(screen.queryByText('1234 kcal')).not.toBeInTheDocument();
  });

  it('sends the reply glyph to the post, carrying its count', () => {
    render(<FeedEntry entry={entryFixture()} />);

    // The count is IN the label: a screen reader hears "Reply 3", not a bare
    // "Reply" with the figure stranded in a sighted-only span.
    const link = screen.getByRole('link', { name: 'reply 3' });
    expect(link).toHaveAttribute(
      'href',
      expect.stringContaining(`/circle/${SHARE_ID}`)
    );
    expect(link).toHaveTextContent('3');
  });

  it('leaves the reply count off an unanswered post', () => {
    render(
      <FeedEntry entry={entryFixture({ replies: [], repliesTotal: 0 })} />
    );

    // Nothing to count — the label says just "Reply", and no 0 is drawn.
    expect(screen.getByRole('link', { name: 'reply' })).not.toHaveTextContent(
      /\d/
    );
  });

  it('carries the reaction count in the heart label', () => {
    render(<FeedEntry entry={entryFixture()} />);

    const heart = screen.getByRole('button', { name: 'heart 2' });
    expect(heart).toHaveTextContent('2');
    expect(heart.querySelector('svg')).toHaveAttribute('fill', 'none');
  });

  it('uses a tinted filled glyph only while my reaction is on', () => {
    const post = (mine: boolean) => (
      <FeedEntry entry={entryFixture({ reactions: { count: 2, mine } })} />
    );
    const { rerender } = render(post(true));
    const heart = screen.getByRole('button', { name: 'heart 2' });
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    expect(heart.querySelector('svg')).toHaveAttribute('fill', 'currentColor');
    expect(heart.querySelector('svg')).toHaveClass(
      'size-[20px]',
      'text-kallo-danger'
    );

    rerender(post(false));
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    expect(heart.querySelector('svg')).toHaveAttribute('fill', 'none');
    expect(heart.querySelector('svg')).toHaveClass('size-[20px]');
    expect(heart.querySelector('svg')).not.toHaveClass('text-kallo-danger');
  });

  it('hides the heart count on an unreacted post, like the reply glyph', () => {
    render(
      <FeedEntry
        entry={entryFixture({ reactions: { count: 0, mine: false } })}
      />
    );

    const heart = screen.getByRole('button', { name: 'heart' });
    expect(heart).not.toHaveTextContent(/\d/);
  });

  it("copies someone else's precise post from its menu", async () => {
    render(<FeedEntry entry={entryFixture()} />);

    expect(screen.queryByText('logCopy')).not.toBeInTheDocument();
    await pickFromMenu(userEvent.setup(), 'logCopy');
    expect(logMutate).toHaveBeenCalledWith({ shareId: SHARE_ID, factor: 1 });
  });

  it('marks a cheat post as a cheat occasion', () => {
    // It used to be indistinguishable from a weighed meal: same bar, same
    // exact kcal. That claimed a precision the logger never had.
    const entry = entryFixture();
    render(
      <FeedEntry
        entry={{
          ...entry,
          meal: {
            ...entry.meal,
            entryMode: 'cheat',
          },
        }}
      />
    );

    // The chip and the `≈` are the whole difference. Everything else is the
    // ordinary post anatomy — the composition bar and the macro legend stay,
    // because it is still a meal someone ate and a different shape made it
    // harder to read rather than more honest.
    expect(screen.getByText('badge')).toBeInTheDocument();
    expect(screen.getByText(/≈/)).toBeInTheDocument();
    // The protein figure from the fixture, proving the legend survived — the
    // cheat branch used to replace this whole block.
    expect(screen.getByText(/38\s*g/)).toBeInTheDocument();
  });

  it('leaves a precise post untouched', () => {
    render(<FeedEntry entry={entryFixture()} />);

    expect(screen.queryByText('badge')).not.toBeInTheDocument();
    expect(screen.queryByText(/≈/)).not.toBeInTheDocument();
    // The exact kcal figure, no approximation marker.
    expect(screen.getByText('420 kcal')).toBeInTheDocument();
  });

  it('hides the copy action on a cheat post', () => {
    // It has no item rows to reproduce, so the server refuses it — the button
    // was a guaranteed error. Cheat meals travel as a directed invite, where
    // the recipient reopens the sliders and sets their own amounts.
    const entry = entryFixture();
    render(
      <FeedEntry
        entry={{ ...entry, meal: { ...entry.meal, entryMode: 'cheat' } }}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'more' })
    ).not.toBeInTheDocument();
  });
});
