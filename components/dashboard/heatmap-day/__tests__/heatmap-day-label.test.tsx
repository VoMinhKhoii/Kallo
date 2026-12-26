// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HeatmapCell } from '@/lib/core/types/dashboard';
import { useHeatmapDayLabel } from '../heatmap-day-label';

const BASE: HeatmapCell = {
  date: '2026-10-20',
  ratio: null,
  consumedRatio: null,
  calories: null,
  status: 'unlogged',
};

function labelOf(cell: HeatmapCell) {
  const { result } = renderHook(() => useHeatmapDayLabel());
  return result.current(cell);
}

describe('useHeatmapDayLabel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 9, 21, 12) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('heads an awaiting day with its date and kcal', () => {
    expect(labelOf({ ...BASE, status: 'partial', calories: 1240.4 })).toEqual({
      heading: 'Tue, Oct 20 · kcal',
      status: 'partial',
    });
  });

  it('names a skipped day by its calories, then says it was skipped', () => {
    expect(
      labelOf({
        ...BASE,
        status: 'partial',
        consumedRatio: 0.45,
        calories: 900,
        skipped: true,
      })
    ).toEqual({ heading: 'Tue, Oct 20 · kcal', status: 'light, skipped' });
  });

  it('names a logged day by its tier, with no percentage', () => {
    expect(
      labelOf({ ...BASE, status: 'logged', ratio: 0.43, calories: 828 })
    ).toEqual({ heading: 'Tue, Oct 20 · kcal', status: 'light' });
  });

  it('says nothing about a cheat meal', () => {
    expect(
      labelOf({
        ...BASE,
        status: 'logged',
        ratio: 1.3,
        consumedRatio: 1.3,
        calories: 2600,
        hasCheatMeal: true,
      }).status
    ).toBe('overTarget');
  });

  it('shows only the date on a day with nothing logged', () => {
    expect(labelOf(BASE)).toEqual({
      heading: 'Tue, Oct 20',
      status: 'notLogged',
    });
  });
});
