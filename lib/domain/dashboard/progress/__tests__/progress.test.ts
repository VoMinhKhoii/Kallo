import { describe, expect, it } from 'vitest';
import { dayKeyToUtcDate, shiftDayKey } from '@/lib/core/date/day-key';
import { WEEK_STARTS } from '@/lib/core/regional/regional';
import type { HeatmapCell, HeatmapData } from '@/lib/core/types/dashboard';
import type { WeightSummaryData } from '@/lib/core/types/weight';
import { buildCalorieAdherenceHeatmapData } from '@/lib/domain/dashboard/adherence';
import { progressHistory } from '../progress';

const today = '2026-12-25';
const older = shiftDayKey(today, -370);
const weights = (
  entries: Record<string, number>,
  goal: WeightSummaryData['goalDirection'] = 'down'
) =>
  ({
    weightDates: Object.keys(entries),
    weights: Object.values(entries),
    goalDirection: goal,
    weightPlaceholder: 70,
  }) as WeightSummaryData;

function cell(
  date: string,
  ratio: number | null,
  extra?: Partial<HeatmapCell>
): HeatmapCell {
  return {
    date,
    status: 'logged',
    ratio,
    calories: 2000 * (ratio ?? 1),
    consumedRatio: ratio,
    ...extra,
  };
}

const heatmap = (...cells: HeatmapCell[]): HeatmapData => ({
  cells: [cells],
  monthHeaders: [],
});
const archive = { weight: weights({ [older]: 63 }), heatmap: heatmap() };

describe('a shared period for calories and weight', () => {
  it('keeps rolling periods consecutive and aligns whole calendar months for every regional week start', () => {
    for (let i = 0; i < 366; i++) {
      const now = shiftDayKey('2024-01-01', i);
      const first = shiftDayKey(now, -370);
      const history = progressHistory(
        now,
        {},
        { weight: weights({ [first]: 65 }), heatmap: heatmap() }
      );
      expect(history.views.month).toHaveLength(12);
      expect(history.views.ninetyDays).toHaveLength(4);
      for (const view of ['month', 'ninetyDays'] as const) {
        let end = history.views[view][0].last;
        for (const span of history.views[view]) {
          expect(span.last).toBe(end);
          if (view === 'month') expect(span.first.endsWith('-01')).toBe(true);
          else expect(span.first).toBe(shiftDayKey(end, -89));
          end = shiftDayKey(span.first, -1);
        }
        for (const weekStart of WEEK_STARTS) {
          const page = history.page(view, 0, weekStart);
          expect((page.lead + weekStart) % 7).toBe(
            dayKeyToUtcDate(page.first).getUTCDay()
          );
          expect(page.weeks).toBeLessThanOrEqual(view === 'month' ? 6 : 14);
          expect(page.dates.filter((d) => d.isToday)).toHaveLength(1);
        }
      }
    }
  });

  it('stops at the first record, preserves gaps, and offers only the next unknown page', () => {
    const recent = {
      weight: weights({}),
      heatmap: heatmap(cell('2026-10-02', 1)),
    };
    const history = progressHistory(today, recent);
    expect(history.views.month.map((p) => p.first)).toEqual([
      '2026-12-01',
      '2026-11-01',
      '2026-10-01',
      '2026-09-01',
    ]);
    expect(history.page('month', 1, 0).counts.onTarget).toBe(0);
    expect(history.page('month', 3, 0).pending).toBe(true);
    expect(history.page('ninetyDays', 1, 1).pending).toBe(true);
    const settled = progressHistory(today, recent, {
      weight: weights({}),
      heatmap: heatmap(),
    });
    expect(settled.page('ninetyDays', 1, 1).position).toBe(0);
    expect(settled.page('month', 3, 1).position).toBe(2);
    expect(progressHistory(today, {}).views.month).toHaveLength(1);
    expect(
      progressHistory(today, {}, undefined, true).page('month', 1, 0).pending
    ).toBe(true);
    expect(progressHistory(today, {}, archive).views.month).toHaveLength(12);
  });

  it('keeps readable months without a way into an archive that cannot load yet', () => {
    const heat = heatmap(cell('2026-10-02', 1));
    const history = progressHistory(today, { heatmap: heat });
    expect(history.page('month', 2, 1).hasEarlier).toBe(false);
    expect(history.page('ninetyDays', 0, 1).hasEarlier).toBe(false);
  });

  it('uses actual dates for leap day and the latest answer across overlapping windows', () => {
    const now = '2024-02-29';
    const page = progressHistory(
      now,
      {
        heatmap: heatmap(cell('2024-02-28', 1)),
        weight: weights({ [now]: 70 }),
      },
      {
        heatmap: heatmap(cell('2024-02-28', 0.7), cell('2024-02-20', 1)),
        weight: weights({ '2024-02-06': 80, [now]: 71 }),
      }
    ).page('month', 0, 6);
    expect(page.dates).toHaveLength(29);
    expect(page.counts).toEqual({ onTarget: 1, under: 0, over: 0 });
    expect(page.weight.points.map((p) => p.kg)).toEqual([70]);
  });

  it('counts only the days on screen, with partial and skipped days under and today still open', () => {
    const partial = { status: 'partial' as const };
    const history = progressHistory(today, {
      heatmap: heatmap(
        cell(today, 0.4, partial),
        cell('2026-12-24', 0.8, partial),
        cell('2026-12-23', 0.85),
        cell('2026-12-22', 0.5, { ...partial, skipped: true }),
        cell('2026-12-21', 1.15, { hasCheatMeal: true }),
        cell('2026-12-20', 1.151),
        cell('2026-12-19', 0.7, { hasCheatMeal: true }),
        cell('2026-12-18', null),
        cell('2026-12-17', 0.5, partial),
        cell('2026-11-30', 0.5, partial)
      ),
    });
    const page = history.page('month', 0, 1);
    expect(page.counts).toEqual({ onTarget: 2, under: 4, over: 1 });
    expect(page.waiting.map((d) => d.date)).toEqual([
      '2026-12-24',
      '2026-12-17',
    ]);
    expect(page.dates[21]).toMatchObject({
      unconfirmed: true,
      waiting: false,
      skipped: true,
    });
    expect(page.dates[24]).toMatchObject({
      mark: null,
      unconfirmed: false,
      calories: 800,
    });
    expect(history.page('month', 1, 1).waiting.map((d) => d.date)).toEqual([
      '2026-11-30',
    ]);
    expect(history.page('ninetyDays', 0, 1).waiting).toHaveLength(3);
  });

  it('reads a real Monday-first response by date even across New Year', () => {
    const heatmap = buildCalorieAdherenceHeatmapData({
      range: '90d',
      dailyCalories: [
        { date: '2026-12-31', calories: 2000 },
        { date: '2027-01-01', calories: 2000 },
      ],
      calorieTarget: 2000,
      timezoneOffset: 0,
      now: new Date('2027-01-01T12:00:00Z'),
    });
    const page = progressHistory('2027-01-01', { heatmap }).page(
      'ninetyDays',
      0,
      0
    );
    expect(page.dates.at(-2)).toMatchObject({
      date: '2026-12-31',
      mark: 'onTarget',
    });
    expect(page.counts.onTarget).toBe(1);
  });
});

describe('weight readings', () => {
  it('compares with a recent prior weigh-in on a month, and stays inside a 90-day span', () => {
    const data = {
      weight: weights({ '2026-10-01': 75, '2026-11-30': 72, '2026-12-10': 70 }),
    };
    const history = progressHistory(today, data, archive);
    const month = history.page('month', 0, 1);
    expect(month.weight.line.map((p) => p.index)).toEqual([-1, 9]);
    expect(month.weight.change).toEqual({
      amount: 2,
      direction: 'down',
      tone: 'good',
    });
    expect(history.page('ninetyDays', 0, 1).weight.change?.amount).toBe(5);
    expect(history.page('month', 3, 1).weight.current).toBeUndefined();
    expect(month.dates[0].kg).toBeUndefined();
  });

  it('does not invent a change from unknown history, a stale baseline or an empty month', () => {
    const weight = weights({ '2026-10-02': 72, '2026-10-12': 71 });
    const history = progressHistory(today, { weight });
    expect(history.page('month', 2, 1).weight.change).toBeNull();
    expect(history.page('month', 0, 1).weight.line).toHaveLength(0);
    expect(history.page('month', 0, 1).weight.current?.kg).toBe(71);
    expect(
      progressHistory(today, { weight }, archive).page('month', 2, 1).weight
        .change?.amount
    ).toBe(1);
  });

  it.each([
    ['down', 70.2, 'flat', 'neutral'],
    ['up', 70.3, 'up', 'good'],
    ['flat', 69.5, 'down', 'good'],
    ['flat', 69.4, 'down', 'bad'],
    ['down', 71, 'up', 'bad'],
    ['up', 30, 'down', 'bad'],
  ] as const)('matches the %s goal for %s kg', (goal, kg, direction, tone) => {
    const weight = weights({ '2026-12-01': 70, [today]: kg }, goal);
    const page = progressHistory(today, { weight }).page('month', 0, 1);
    expect(page.weight.change).toMatchObject({ direction, tone });
    const { low, high, ticks } = page.weight.scale;
    expect(low).toBeLessThanOrEqual(Math.min(70, kg));
    expect(high).toBeGreaterThanOrEqual(Math.max(70, kg));
    expect(ticks.length).toBeLessThanOrEqual(4);
  });
});
