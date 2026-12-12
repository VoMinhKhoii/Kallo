import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

// Local next-intl double: the placeholder's whole point is the interpolated
// author name — and its absence — which the global key-echoing mock would hide.
vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string, values?: { name?: string }) => {
    if (key === 'replyTo') return `Reply to ${values?.name}…`;
    if (key === 'replyPlaceholder') return 'Reply…';
    return key;
  },
}));
vi.mock('@/components/shared/profile-avatar', () => ({
  ProfileAvatar: () => null,
}));
const mutate = vi.fn();
vi.mock('@/hooks/social/sharing/use-create-reply', () => ({
  useCreateReply: () => ({ isPending: false, mutate }),
}));
vi.mock('@/hooks/profile/use-profile', () => ({
  useMyProfile: () => ({ data: null }),
}));

import { SHARE_ID } from '@/components/groups/__tests__/fixtures';
import { ReplyComposer } from '@/components/groups/share-thread/reply-composer';

describe('ReplyComposer', () => {
  it.each([
    null,
    'More',
    'Thanks',
  ])('clears only the submitted reply, next draft %s', (next) => {
    render(<ReplyComposer shareId={SHARE_ID} />);
    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'Thanks' } });
    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    expect(mutate).toHaveBeenCalledWith(
      { shareId: SHARE_ID, body: 'Thanks' },
      expect.any(Object)
    );
    if (next !== null) {
      fireEvent.change(field, { target: { value: '' } });
      fireEvent.change(field, { target: { value: next } });
    }
    act(() => mutate.mock.lastCall?.[1].onSuccess());
    expect(field).toHaveValue(next ?? '');
  });

  it('opens addressed to the post author, with no toggle', () => {
    render(<ReplyComposer authorName="Minh" shareId={SHARE_ID} />);

    // The placeholder IS the affordance: there is no "Reply" link to press
    // first, and the interpolated name says whose post you are answering.
    expect(screen.getByPlaceholderText('Reply to Minh…')).toBeInTheDocument();
    // `queryByRole` honours `aria-hidden`, so this proves the collapsed send
    // button is not exposed — not merely that it is styled away. It was
    // querying the label 'reply', which the button stopped using, so it could
    // no longer fail.
    expect(screen.queryByRole('button', { name: 'send' })).toBeNull();
  });

  it('keeps the send button outside the pill', async () => {
    // The button is the pill's SIBLING: at rest the capsule is unbroken across
    // the page, and it shortens only once there is a draft. Inside the pill it
    // had to hold a permanent hole for a button that is usually absent.
    const { container } = render(
      <ReplyComposer authorName="Minh" shareId={SHARE_ID} />
    );

    const pill = container.querySelector('[data-testid="reply-pill"]');
    expect(pill).not.toBeNull();

    await userEvent.type(screen.getByRole('textbox'), 'ngon');

    const send = screen.getByRole('button', { name: 'send' });
    expect(pill).not.toContainElement(send);
    // Same form, so it still submits the field beside it.
    expect(send.closest('form')).toBe(pill?.closest('form'));
  });

  it('drops the name on your own post — you are not replying to yourself', () => {
    // No author name is the caller's way of saying "this post is yours"; the
    // placeholder falls back to the plain "Reply…" rather than addressing the
    // reader by their own handle.
    render(<ReplyComposer shareId={SHARE_ID} />);

    expect(screen.getByPlaceholderText('Reply…')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Reply to/)).toBeNull();
  });
});
