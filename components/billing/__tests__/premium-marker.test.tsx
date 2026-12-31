// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PremiumChip } from '@/components/billing/premium-chip';

// The Premium marker. Its colours are `--kallo-premium-*` tokens, so this pins
// the token classes and the geometry the spec fixes, not hexes.

describe('PremiumChip', () => {
  it('renders the Premium label as the soft blue 18px pill', () => {
    render(<PremiumChip />);
    const chip = screen.getByText('premium.chip');

    expect(chip.className).toContain('h-[18px]');
    expect(chip.className).toContain('px-[7px]');
    expect(chip.className).toContain('rounded-full');
    expect(chip.className).toContain('text-[11px]');
    expect(chip.className).toContain('font-semibold');
    expect(chip.className).toContain('bg-kallo-premium-fill');
    expect(chip.className).toContain('border-kallo-premium-edge');
    expect(chip.className).toContain('text-kallo-premium-ink');
    // The old yellow marker ink must be gone.
    expect(chip.className).not.toContain('kallo-highlight');
  });
});
