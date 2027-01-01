// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ComposerSendButton } from '../composer-send-button';

it('keeps the same button footprint when the send arrow becomes a stop square', () => {
  const props = { canSubmit: true, onSubmit: vi.fn(), onCancel: vi.fn() };
  const { rerender } = render(
    <ComposerSendButton {...props} showStop={false} />
  );
  const send = screen.getByRole('button');
  expect(send).toHaveClass('size-11', 'p-1', 'rounded-full', 'bg-clip-content');
  fireEvent.click(send);
  expect(props.onSubmit).toHaveBeenCalledOnce();
  expect(send.querySelector('svg')).toHaveAttribute('fill', 'currentColor');
  expect(send.querySelector('svg')).toHaveClass('size-icon-primary');

  rerender(<ComposerSendButton {...props} showStop />);
  const stop = screen.getByRole('button');
  expect(stop).toBe(send);
  expect(stop).toHaveClass('size-11', 'p-1', 'rounded-full', 'bg-clip-content');
  fireEvent.click(stop);
  expect(props.onCancel).toHaveBeenCalledOnce();
  expect(props.onSubmit).toHaveBeenCalledOnce();
  expect(stop.querySelector('svg')).toHaveAttribute('fill', 'currentColor');
  expect(stop.querySelector('svg')).toHaveClass('size-icon-small');
});
