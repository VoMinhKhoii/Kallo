// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InlineRetry } from '../inline-retry';

describe('InlineRetry', () => {
  it('announces a red message with a native button stacked under it', () => {
    const onRetry = vi.fn();
    render(
      <InlineRetry message="searchError" onRetry={onRetry} isRetrying={false} />
    );

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveClass('flex-col', 'items-center', 'text-center');
    expect(screen.getByText('searchError')).toHaveClass('text-kallo-error');

    const button = screen.getByRole('button', { name: 'retry' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('text-kallo-text', 'min-h-11');
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute('aria-busy', 'false');
    expect(screen.queryByTestId('inline-retry-spinner')).toBeNull();

    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a spinner while busy and keeps the label in place for width and name', () => {
    const onRetry = vi.fn();
    render(<InlineRetry message="searchError" onRetry={onRetry} isRetrying />);

    const button = screen.getByRole('button', { name: 'retry' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('retry')).toHaveClass('opacity-0');
    expect(screen.getByTestId('inline-retry-spinner')).toHaveAttribute(
      'aria-hidden',
      'true'
    );

    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('puts an underlined action beside the message when asked to', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <InlineRetry
        layout="adjacent"
        role="alert"
        message="unknown"
        actionLabel="checkAgain"
        onRetry={onRetry}
        isRetrying={false}
      />
    );

    expect(screen.getByRole('alert')).not.toHaveClass('flex-col');
    expect(screen.getByText('unknown')).toHaveClass('text-kallo-error', 'me-2');
    const button = screen.getByRole('button', { name: 'checkAgain' });
    expect(button).toHaveClass(
      'underline',
      'font-semibold',
      'whitespace-nowrap',
      'min-w-11',
      'after:-inset-y-3'
    );
    await userEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <InlineRetry
        layout="adjacent"
        message="unknown"
        actionLabel="checkAgain"
        onRetry={onRetry}
        isRetrying
      />
    );
    const busy = screen.getByRole('button', { name: 'checkAgain' });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(busy);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
