// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HeatmapCell } from '@/lib/core/types/dashboard';

vi.mock('@/components/dashboard/heatmap-day/awaiting-day-dialog', () => ({
  AwaitingDayDialog: ({ date }: { date: string }) => <p>dialog {date}</p>,
}));

import { AdherenceHeatmap } from '../adherence-heatmap';
import { HEATMAP_CELL_PAINTS } from '../heatmap-colors';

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

describe('AdherenceHeatmap', () => {
  it('draws a skipped day like an empty one and does not ask about it', async () => {
    render(
      <AdherenceHeatmap
        data={{ cells: [[waiting], [skipped]], monthHeaders: [] }}
        range="30d"
        userId="user-1"
        todayDate="2026-10-21"
      />
    );

    const cell = screen.getByRole('button', { name: /Oct 20.*skipped/ });
    const ring = HEATMAP_CELL_PAINTS.awaiting.ringClass as string;
    expect(cell).not.toHaveClass(ring);
    expect(cell).toHaveAttribute('aria-disabled', 'false');
    await userEvent.click(cell);
    expect(screen.queryByText(/^dialog/)).not.toBeInTheDocument();

    const open = screen.getByRole('button', { name: /Oct 19.*partial/ });
    expect(open).toHaveClass(ring);
    await userEvent.click(open);
    expect(screen.getByText('dialog 2026-10-19')).toBeInTheDocument();
  });
});
