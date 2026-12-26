// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HeatmapCell } from '@/lib/core/types/dashboard';

vi.mock('@/components/dashboard/heatmap-day/awaiting-day-dialog', () => ({
  AwaitingDayDialog: (props: { date: string; isSkipped: boolean }) => (
    <p>{`dialog ${props.date}${props.isSkipped ? ' skipped' : ''}`}</p>
  ),
}));

import { AdherenceHeatmap } from '../adherence-heatmap';
import { HEATMAP_CELL_PAINTS, heatmapTierPaint } from '../heatmap-colors';

const waiting: HeatmapCell = {
  date: '2026-10-19',
  ratio: null,
  consumedRatio: 0.45,
  calories: 900,
  status: 'partial',
};
const skipped: HeatmapCell = {
  ...waiting,
  date: '2026-10-20',
  skipped: true,
};

function renderDays(...days: HeatmapCell[]) {
  render(
    <AdherenceHeatmap
      data={{ cells: days.map((day) => [day]), monthHeaders: [] }}
      range="30d"
      userId="user-1"
      todayDate="2026-10-21"
    />
  );
}

describe('AdherenceHeatmap', () => {
  it('draws a skipped day by its calories, unasked, and still opens it', async () => {
    renderDays(waiting, skipped);

    const cell = screen.getByRole('button', { name: /Oct 20.*skipped/ });
    const ring = HEATMAP_CELL_PAINTS.awaiting.ringClass as string;
    expect(cell).not.toHaveClass(ring);
    expect(cell).toHaveStyle({ ...heatmapTierPaint('light') });
    await userEvent.click(cell);
    expect(screen.getByText('dialog 2026-10-20 skipped')).toBeInTheDocument();

    const open = screen.getByRole('button', { name: /Oct 19.*partial/ });
    expect(open).toHaveClass(ring);
    await userEvent.click(open);
    expect(screen.getByText('dialog 2026-10-19')).toBeInTheDocument();
  });

  it('goes by calories alone on a day with a cheat meal', () => {
    renderDays({
      ...waiting,
      ratio: 1,
      consumedRatio: 1,
      status: 'logged',
      hasCheatMeal: true,
    });
    const cell = screen.getByRole('button', { name: /Oct 19.*onTarget/ });
    expect(cell).toHaveStyle({ ...heatmapTierPaint('onTarget') });
  });
});
