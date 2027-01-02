// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MacroDial } from '../macro-dial';

function renderDial(atLeast?: boolean, radius = 44) {
  return render(
    <MacroDial
      atLeast={atLeast}
      current={42.4}
      dialKey="protein"
      label="Protein"
      radius={radius}
      target={140}
    />
  );
}

describe('MacroDial', () => {
  it.each([32, 56])('keeps the data icon size at radius %i', (radius) => {
    const { container } = renderDial(false, radius);
    const icon = container.querySelector<SVGSVGElement>(
      'svg[fill="currentColor"]'
    );
    expect(icon).toHaveAttribute('stroke', 'none');
    expect(icon).toHaveClass('size-icon-small');
    expect(icon?.style.width).toBe('');
    expect(icon?.style.height).toBe('');
  });

  it('shows the grams eaten over the target', () => {
    renderDial();
    expect(screen.getByText('42g')).toBeInTheDocument();
    expect(screen.getByText('/140g')).toBeInTheDocument();
  });

  it('marks a total missing a meal’s value as a floor', () => {
    renderDial(true);
    expect(screen.getByText('≥42g')).toBeInTheDocument();
  });
});
