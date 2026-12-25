// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CardDisclosureButton } from '../card-disclosure-button';

describe('CardDisclosureButton', () => {
  const baseProps = {
    label: 'Toggle details',
    isExpanded: false,
    onToggle: vi.fn(),
  };

  it('stretches the disclosure over the entire card', () => {
    render(<CardDisclosureButton {...baseProps} />);

    const button = screen.getByRole('button', { name: 'Toggle details' });
    expect(button).toHaveClass('absolute', 'inset-0', 'size-full');
  });

  it('toggles once per Enter or Space press', async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    render(<CardDisclosureButton {...baseProps} onToggle={onToggle} />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onToggle).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it('is reachable by keyboard with a visible focus ring', () => {
    render(<CardDisclosureButton {...baseProps} />);

    const button = screen.getByRole('button', { name: 'Toggle details' });
    expect(button.className).toContain('focus-visible:ring-2');
  });

  it('reports its expanded state and toggles on click', async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    render(<CardDisclosureButton {...baseProps} onToggle={onToggle} />);

    const button = screen.getByRole('button', { name: 'Toggle details' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('flips the chevron once expanded', () => {
    const { container } = render(
      <CardDisclosureButton {...baseProps} isExpanded />
    );

    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('svg')?.getAttribute('class')).toContain(
      'rotate-180'
    );
  });
});
