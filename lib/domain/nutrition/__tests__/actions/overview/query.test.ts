import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('@/lib/infra/db/client', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  return { db: drizzle(query) };
});

import {
  countLoggedDaysLast30,
  fetchDailyCalorieTotals,
  fetchOverviewRows,
} from '@/lib/domain/nutrition/actions/overview/query';

const args = {
  userId: '11111111-1111-4111-8111-111111111111',
  startDate: '2026-12-01',
  endDate: '2026-12-07',
  startAt: new Date('2026-11-30T17:00:00Z'),
  exclusiveEndAt: new Date('2026-12-07T17:00:00Z'),
  timezoneOffset: -420,
};

const itemOrMeal = (column: string) =>
  `(case when "meal_items"."id" is null then "meals"."${column}" else "meal_items"."${column}" end)::float8`;

describe('overview reads', () => {
  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue({ rows: [] });
  });

  it.each([
    ['countLoggedDaysLast30', countLoggedDaysLast30],
    ['fetchDailyCalorieTotals', fetchDailyCalorieTotals],
    ['fetchOverviewRows', fetchOverviewRows],
  ])(
    '%s counts a cheat meal, which has no items, at its own calories',
    async (_name, read) => {
      await read(args);

      const statement = query.mock.calls[0][0] as string;
      expect(statement).toContain('left join "meal_items"');
      expect(statement).not.toContain('inner join "meal_items"');
      expect(statement).toContain(itemOrMeal('calories_kcal'));
    }
  );

  it('reads the macros of a meal without items from the meal', async () => {
    await fetchOverviewRows(args);

    const statement = query.mock.calls[0][0] as string;
    for (const macro of ['protein_g', 'carbohydrate_g', 'fat_g', 'fiber_g']) {
      expect(statement).toContain(itemOrMeal(macro));
    }
  });
});
