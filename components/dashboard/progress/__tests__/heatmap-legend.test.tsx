// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HeatmapLegend } from '../heatmap-legend';

describe('HeatmapLegend', () => {
  it('names every kind of cell the grid can paint', () => {
    render(<HeatmapLegend numWeeks={14} />);

    // A legend that omits a kind the grid draws quietly reclassifies it.
    for (const key of ['notLogged', 'onTarget', 'overTarget', 'partial']) {
      expect(screen.getByText(key)).toBeInTheDocument();
    }
    expect(screen.queryByText('cheatDay')).not.toBeInTheDocument();
  });

  it('keeps the ring on the one cell that has one', () => {
    render(<HeatmapLegend numWeeks={14} />);

    const swatch = screen.getByText('partial').previousElementSibling;
    expect(swatch).toHaveClass('border', 'border-kallo-text-muted');
  });
});
