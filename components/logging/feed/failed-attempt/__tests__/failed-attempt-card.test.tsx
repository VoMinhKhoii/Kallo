// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FailedAttemptCard } from '@/components/logging/feed/failed-attempt/failed-attempt-card';
import { formatTime } from '@/lib/core/date/format-time';
import type { ChatMessage } from '@/lib/core/types/meal';

const failed: ChatMessage = {
  id: 'msg-1',
  role: 'assistant',
  content: '',
  userInput: 'bún chả hà nội, 2 nem rán',
  timestamp: new Date('2026-12-14T12:41:00'),
  failure: { retryable: true },
};

function renderCard(
  props: Partial<Parameters<typeof FailedAttemptCard>[0]> = {}
) {
  const onRetry = vi.fn();
  const onDiscard = vi.fn();
  render(
    <FailedAttemptCard
      message={failed}
      canRetry
      busy={false}
      onRetry={onRetry}
      onDiscard={onDiscard}
      {...props}
    />
  );
  return { onRetry, onDiscard };
}

describe('FailedAttemptCard', () => {
  it('quotes the submitted label and announces a calm explanation', () => {
    renderCard();

    expect(screen.getAllByText('bún chả hà nội, 2 nem rán')).toHaveLength(1);
    expect(
      screen.getByText(formatTime(failed.timestamp, 'en'))
    ).toBeInTheDocument();
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('failedAttempt.message');
  });

  it('offers Try again and Discard as keyboard-reachable buttons', () => {
    const { onRetry, onDiscard } = renderCard();

    const retry = screen.getByRole('button', {
      name: 'failedAttempt.tryAgain',
    });
    const discard = screen.getByRole('button', { name: 'discard' });
    retry.focus();
    expect(retry).toHaveFocus();
    fireEvent.click(retry);
    fireEvent.click(discard);

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('disables Try again while another run is busy', () => {
    const { onRetry } = renderCard({ busy: true });

    const retry = screen.getByRole('button', {
      name: 'failedAttempt.tryAgain',
    });
    expect(retry).toBeDisabled();
    fireEvent.click(retry);
    expect(onRetry).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'discard' })).toBeEnabled();
  });

  it('says a non-retryable failure cannot be retried and offers only Discard', () => {
    renderCard({
      message: { ...failed, failure: { retryable: false } },
      canRetry: false,
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'failedAttempt.cannotRetry'
    );
    expect(
      screen.queryByRole('button', { name: 'failedAttempt.tryAgain' })
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'discard' })).toBeEnabled();
  });

  it('keeps a localized reason from a known refusal', () => {
    renderCard({
      message: {
        ...failed,
        failure: {
          retryable: true,
          reason: 'Bữa trước vẫn đang được phân tích',
        },
      },
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Bữa trước vẫn đang được phân tích'
    );
  });

  it('explains a used-up daily allowance and offers no Try again', () => {
    renderCard({
      message: {
        ...failed,
        failure: { retryable: false, dailyLimit: true },
      },
      canRetry: false,
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'failedAttempt.dailyLimit.card'
    );
    expect(
      screen.queryByRole('button', { name: 'failedAttempt.tryAgain' })
    ).toBeNull();
  });

  it('shows the explanation in error red with two equal actions', () => {
    renderCard();

    expect(screen.getByRole('status')).toHaveClass('text-kallo-error');
    const row = screen.getByRole('button', {
      name: 'failedAttempt.tryAgain',
    }).parentElement;
    expect(row).toHaveClass('grid-cols-[1fr_auto_1fr]');
  });

  it('clears the desktop toast only when it is the last card on a fine pointer', () => {
    renderCard();

    const card = screen.getByRole('article');
    expect(card).toHaveClass('lg:pointer-fine:last:mb-20');
    expect(card.className).not.toMatch(/(^|\s)(mb-|last:mb-)/);
  });

  it('never shows the raw transport error', () => {
    renderCard({
      message: { ...failed, content: 'Analysis stream ended unexpectedly' },
    });

    expect(screen.queryByText(/ended unexpectedly/)).toBeNull();
  });
});
