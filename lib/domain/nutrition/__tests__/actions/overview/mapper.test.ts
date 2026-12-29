import { describe, expect, it } from 'vitest';
import { mapOverviewRowsToDto } from '@/lib/domain/nutrition/actions/overview/mapper';
import type { OverviewMealItemRow } from '@/lib/domain/nutrition/actions/overview/query';
import {
  DEFAULT_NUTRIENTS,
  MORE_NUTRIENTS,
} from '@/lib/domain/nutrition/catalog/nutrients';
import type { CalorieAverages } from '@/lib/domain/nutrition/types';
import type { userProfiles } from '@/lib/infra/db/schema';

/** No prior window logged — the delta figure simply has nothing to compare. */
const NO_PREVIOUS: CalorieAverages = {
  all: { averagePerDay: null, days: 0 },
  complete: { averagePerDay: null, days: 0 },
};

/** A prior window WITH data, to prove the field is forwarded and not rebuilt. */
const PREVIOUS: CalorieAverages = {
  all: { averagePerDay: 1800, days: 7 },
  complete: { averagePerDay: 2100, days: 5 },
};

const baseProfile = {
  biologicalSex: 'male',
  age: 35,
  countryOfOrigin: 'VN',
  countryOfResidence: 'VN',
  calorieTarget: 2000,
  proteinTargetG: 100,
  carbsTargetG: 200,
  fatTargetG: 70,
} as typeof userProfiles.$inferSelect;

function row(overrides: Partial<OverviewMealItemRow>): OverviewMealItemRow {
  return {
    localDate: '2026-04-25',
    calories: 100,
    proteinG: 10,
    carbohydrateG: 20,
    fatG: 5,
    fiberG: 2,
    sourceCode: null,
    typeEn: null,
    typeVn: null,
    calciumMg: 50,
    ironMg: 1,
    vitaminCMg: 5,
    phosphorusMg: 40,
    vitaminB1Mg: 0.1,
    vitaminB2Mg: 0.1,
    vitaminPpMg: 1,
    vitaminAMcg: 20,
    betaCaroteneMcg: 100,
    sodiumMg: 50,
    magnesiumMg: 10,
    potassiumMg: 100,
    zincMg: 1,
    copperMcg: 20,
    manganeseMg: 0.1,
    vitaminB12Mcg: 0.1,
    vitaminB9Mcg: 10,
    vitaminB5Mg: 0.1,
    vitaminB6Mg: 0.1,
    vitaminEMg: 0.5,
    vitaminKMcg: 1,
    ...overrides,
  };
}

function mapRows(
  rows: OverviewMealItemRow[],
  previousCalorieAverages: CalorieAverages = NO_PREVIOUS
) {
  return mapOverviewRowsToDto({
    rows,
    profile: baseProfile,
    requestedRange: '7d',
    resolvedRange: '7d',
    loggedDaysLast30: rows.length,
    period: {
      startDate: '2026-04-19',
      endDate: '2026-04-25',
      bucketTimezone: 'local',
    },
    previousCalorieAverages,
  });
}

describe('mapOverviewRowsToDto', () => {
  it('lowers confidence when calories have null nutrient data', () => {
    const overview = mapRows([
      row({ localDate: '2026-04-24', calories: 100, calciumMg: 100 }),
      row({ localDate: '2026-04-25', calories: 300, calciumMg: null }),
    ]);
    const calcium = overview.micronutrients.find(
      (card) => card.nutrient === 'calciumMg'
    );

    expect(calcium?.averagePerDay).toBe(50);
    expect(calcium?.confidence).toBe(25);
  });

  it('counts a day that holds only a cheat meal, which has no vitamins', () => {
    const overview = mapRows([
      row({ localDate: '2026-04-24', calories: 2000, proteinG: 100 }),
      row({
        localDate: '2026-04-25',
        calories: 1800,
        proteinG: 60,
        calciumMg: null,
      }),
    ]);
    const protein = overview.macros.find((macro) => macro.key === 'protein');
    const calcium = overview.micronutrients.find(
      (card) => card.nutrient === 'calciumMg'
    );

    expect(overview.calorieAverages.complete).toEqual({
      averagePerDay: 1900,
      days: 2,
    });
    expect(protein?.averagePerDay).toBe(80);
    expect(calcium?.confidence).toBe(52.6);
  });

  it('adds sodium source breakdown and caveat for FAO condiment rows missing sodium', () => {
    const overview = mapRows([
      row({
        calories: 300,
        sourceCode: 'FAO_VN_2007',
        typeEn: 'Condiments, traditional sauces',
        typeVn: 'Gia vị, nước chấm',
        sodiumMg: null,
      }),
      row({ calories: 100, sourceCode: 'USDA', sodiumMg: 100 }),
    ]);
    const sodium = overview.moreNutrients.find(
      (card) => card.nutrient === 'sodiumMg'
    );

    expect(sodium?.caveatKey).toBe('nutrition.caveats.sodium');
    expect(sodium?.sourceBreakdown).toEqual({
      faoVietnamCalorieShare: 0.75,
      faoVietnamConfidence: 0,
      missingSodiumCondimentItems: 1,
    });
  });

  it('excludes partial (under-logged) days from averages and consistency', () => {
    const overview = mapRows([
      row({ localDate: '2026-04-22', calories: 2000, proteinG: 100 }),
      row({ localDate: '2026-04-23', calories: 2000, proteinG: 100 }),
      row({ localDate: '2026-04-24', calories: 2000, proteinG: 100 }),
      // Breakfast-only day: < 85% of the 2000 kcal target.
      row({ localDate: '2026-04-25', calories: 400, proteinG: 10 }),
    ]);

    expect(overview.completeDays).toBe(3);
    expect(overview.partialDays).toBe(1);

    const calories = overview.macros.find((m) => m.key === 'calories');
    // Averaged over the 3 complete days only — not dragged down to 1600 by
    // the partial day ((2000*3 + 400) / 4).
    expect(calories?.averagePerDay).toBe(2000);
    // The partial day is not counted as a calorie/protein consistency miss.
    expect(calories?.consistencyPct).toBe(100);
    const protein = overview.macros.find((m) => m.key === 'protein');
    expect(protein?.consistencyPct).toBe(100);
  });

  it('does not include trend arrays in overview nutrient cards', () => {
    const overview = mapRows([row({})]);

    for (const card of [
      ...overview.micronutrients,
      ...overview.moreNutrients,
    ]) {
      expect('trend' in card).toBe(false);
    }
  });

  it('forwards the previous window averages untouched', () => {
    // Three return paths carry this field; a dropped assignment on any of them
    // would silently remove the delta from the card.
    const overview = mapRows(
      [row({ localDate: '2026-04-25', calories: 2000 })],
      PREVIOUS
    );
    expect(overview.previousCalorieAverages).toEqual(PREVIOUS);
  });

  describe('daySeries', () => {
    it('emits one day bucket per calendar day for the 7d range', () => {
      const overview = mapRows([
        row({ localDate: '2026-04-24', calories: 2000, proteinG: 100 }),
        row({ localDate: '2026-04-25', calories: 2000, proteinG: 100 }),
      ]);

      expect(overview.daySeries.unit).toBe('day');
      // The 7d period spans 2026-04-19..2026-04-25 → 7 day buckets.
      const calories = overview.daySeries.series.find(
        (s) => s.metric === 'calories'
      );
      expect(calories?.buckets).toHaveLength(7);
      // Days with no complete log read null (gap), not zero.
      expect(
        calories?.buckets.find((b) => b.startDate === '2026-04-19')?.value
      ).toBeNull();
      // Logged complete days carry their per-day total.
      expect(
        calories?.buckets.find((b) => b.startDate === '2026-04-25')?.value
      ).toBe(2000);
    });

    it('reports per-metric min/max across non-null buckets for the whisker band', () => {
      const overview = mapRows([
        row({ localDate: '2026-04-23', calories: 1800, proteinG: 90 }),
        row({ localDate: '2026-04-24', calories: 2200, proteinG: 110 }),
        row({ localDate: '2026-04-25', calories: 2000, proteinG: 100 }),
      ]);

      const calories = overview.daySeries.series.find(
        (s) => s.metric === 'calories'
      );
      expect(calories?.min).toBe(1800);
      expect(calories?.max).toBe(2200);
      // ratioOfTarget is the per-day value over the calorie target (2000).
      const peak = calories?.buckets.find((b) => b.startDate === '2026-04-24');
      expect(peak?.ratioOfTarget).toBeCloseTo(1.1);
    });

    it('buckets by week for the 30d range', () => {
      const rows: OverviewMealItemRow[] = [];
      // 28 fully-logged days ending 2026-04-25.
      for (let i = 0; i < 28; i++) {
        const date = new Date(
          Date.parse('2026-04-25T00:00:00.000Z') - i * 86_400_000
        )
          .toISOString()
          .slice(0, 10);
        rows.push(row({ localDate: date, calories: 2000, proteinG: 100 }));
      }
      const overview = mapOverviewRowsToDto({
        rows,
        profile: baseProfile,
        requestedRange: '30d',
        resolvedRange: '30d',
        loggedDaysLast30: 28,
        period: {
          startDate: '2026-03-27',
          endDate: '2026-04-25',
          bucketTimezone: 'local',
        },
        previousCalorieAverages: NO_PREVIOUS,
      });

      expect(overview.daySeries.unit).toBe('week');
      const calories = overview.daySeries.series.find(
        (s) => s.metric === 'calories'
      );
      // 30 days / 7 → 5 week buckets (the final one clamps to the period end).
      expect(calories?.buckets).toHaveLength(5);
    });

    it('buckets by week for the 90d range', () => {
      const rows: OverviewMealItemRow[] = [];
      // 90 fully-logged days ending 2026-04-25.
      for (let i = 0; i < 90; i++) {
        const date = new Date(
          Date.parse('2026-04-25T00:00:00.000Z') - i * 86_400_000
        )
          .toISOString()
          .slice(0, 10);
        rows.push(row({ localDate: date, calories: 2000, proteinG: 100 }));
      }
      const overview = mapOverviewRowsToDto({
        rows,
        profile: baseProfile,
        requestedRange: '90d',
        resolvedRange: '90d',
        loggedDaysLast30: 30,
        period: {
          startDate: '2026-01-26',
          endDate: '2026-04-25',
          bucketTimezone: 'local',
        },
        previousCalorieAverages: NO_PREVIOUS,
      });

      expect(overview.daySeries.unit).toBe('week');
      const calories = overview.daySeries.series.find(
        (s) => s.metric === 'calories'
      );
      // 90 days / 7 → 13 week buckets (the final one clamps to the period end).
      expect(calories?.buckets).toHaveLength(13);
    });

    it('includes every displayed micronutrient in the series', () => {
      const overview = mapRows([
        row({ localDate: '2026-04-25', calciumMg: 600, sodiumMg: 2519 }),
      ]);
      const metrics = overview.daySeries.series.map((s) => s.metric);
      expect(metrics).toEqual([
        'calories',
        'protein',
        'carbohydrate',
        'fat',
        ...DEFAULT_NUTRIENTS,
        ...MORE_NUTRIENTS,
      ]);

      const expectedExtendedValues = {
        fiberG: 2,
        sodiumMg: 2519,
        magnesiumMg: 10,
        potassiumMg: 100,
        zincMg: 1,
        copperMcg: 20,
        manganeseMg: 0.1,
        vitaminB12Mcg: 0.1,
        vitaminB9Mcg: 10,
        vitaminB5Mg: 0.1,
        vitaminB6Mg: 0.1,
        vitaminEMg: 0.5,
        vitaminKMcg: 1,
      } as const;

      for (const nutrient of MORE_NUTRIENTS) {
        const series = overview.daySeries.series.find(
          (candidate) => candidate.metric === nutrient
        );
        expect(
          series?.buckets.find((bucket) => bucket.startDate === '2026-04-25')
            ?.value
        ).toBe(expectedExtendedValues[nutrient]);
      }
    });

    it('returns an empty series for a zero-logged period', () => {
      const overview = mapRows([row({ calories: 0 })]);
      expect(overview.daySeries.series).toHaveLength(0);
    });
  });

  describe('day scope', () => {
    function mapScoped(
      rows: OverviewMealItemRow[],
      dayScope: 'all' | 'complete' | undefined
    ) {
      return mapOverviewRowsToDto({
        rows,
        profile: baseProfile,
        requestedRange: '7d',
        resolvedRange: '7d',
        loggedDaysLast30: rows.length,
        period: {
          startDate: '2026-04-19',
          endDate: '2026-04-25',
          bucketTimezone: 'local',
        },
        dayScope,
        previousCalorieAverages: NO_PREVIOUS,
      });
    }

    // calorieTarget 2000 → partial-day floor is 1000 kcal.
    const completeDay = row({ localDate: '2026-04-24', calories: 2000 });
    const partialDay = row({ localDate: '2026-04-25', calories: 400 });
    const caloriesAvg = (o: ReturnType<typeof mapScoped>) =>
      o.macros.find((m) => m.key === 'calories')?.averagePerDay ?? null;

    it('ships both calorie averages regardless of scope', () => {
      const overview = mapScoped([completeDay, partialDay], undefined);
      // all = (2000 + 400) / 2 logged days; complete = 2000 / 1 strict day.
      expect(overview.calorieAverages.all).toEqual({
        averagePerDay: 1200,
        days: 2,
      });
      expect(overview.calorieAverages.complete).toEqual({
        averagePerDay: 2000,
        days: 1,
      });
    });

    it("days:'all' averages the body over every logged day", () => {
      const overview = mapScoped([completeDay, partialDay], 'all');
      expect(caloriesAvg(overview)).toBe(1200);
      // Counts still report the strict classification.
      expect(overview.completeDays).toBe(1);
      expect(overview.partialDays).toBe(1);
    });

    it("days:'complete' averages the body over strict complete days only", () => {
      const overview = mapScoped([completeDay, partialDay], 'complete');
      expect(caloriesAvg(overview)).toBe(2000);
      expect(overview.completeDays).toBe(1);
    });

    it("days:'complete' with only under-logged days returns a zeroed body", () => {
      const overview = mapScoped(
        [
          row({ localDate: '2026-04-24', calories: 400 }),
          row({ localDate: '2026-04-25', calories: 300 }),
        ],
        'complete'
      );
      expect(overview.completeDays).toBe(0);
      // The body keeps its shape at zero rather than collapsing: every nutrient
      // row is present with its real target and a null average, so the client
      // renders the same page with "—" instead of a separate empty screen.
      expect(overview.macros.length).toBeGreaterThan(0);
      expect(overview.macros.every((m) => m.averagePerDay === 0)).toBe(true);
      expect(overview.micronutrients.length).toBeGreaterThan(0);
      expect(
        overview.micronutrients.every(
          (c) => c.averagePerDay === null && c.percentOfTarget === null
        )
      ).toBe(true);
      expect(overview.micronutrients.every((c) => c.target !== null)).toBe(
        true
      );
      expect(overview.calorieAverages.complete.averagePerDay).toBeNull();
      expect(overview.calorieAverages.all.averagePerDay).toBe(350);

      // The chart is the exception to the zeroed body: the days ARE there,
      // none of them qualifying, so every logged column draws at its real
      // height flagged for greying rather than the chart going blank.
      const calories = overview.daySeries.series.find(
        (s) => s.metric === 'calories'
      );
      expect(
        calories?.buckets.find((b) => b.startDate === '2026-04-24')
      ).toMatchObject({ value: 400, excluded: true });
      expect(
        calories?.buckets.find((b) => b.startDate === '2026-04-25')
      ).toMatchObject({ value: 300, excluded: true });
      // Nothing qualifies, so the whisker band has no spread to report.
      expect(calories?.min).toBeNull();
      expect(calories?.max).toBeNull();
    });

    it('a scope flip greys columns without moving any of them', () => {
      // The invariant the toggle promises: it changes what is AVERAGED, not
      // what was eaten, so no bar may move. What it does instead is grey.
      const rows = [completeDay, partialDay];
      const bucketsFor = (scope: 'all' | 'complete') =>
        mapScoped(rows, scope).daySeries.series.find(
          (s) => s.metric === 'calories'
        )?.buckets ?? [];

      const complete = bucketsFor('complete');
      const all = bucketsFor('all');
      const bucketOn = (buckets: typeof complete, date: string) =>
        buckets.find((b) => b.startDate === date);

      // The complete day holds its height across the toggle, counted either way.
      expect(bucketOn(complete, '2026-04-24')).toMatchObject({
        value: 2000,
        excluded: false,
      });
      expect(bucketOn(all, '2026-04-24')).toMatchObject({
        value: 2000,
        excluded: false,
      });
      // The partial day keeps its real height under BOTH scopes — under
      // 'complete' it is merely flagged, so the client greys it. Dropping it
      // would leave a hole indistinguishable from a day nobody logged.
      expect(bucketOn(complete, '2026-04-25')).toMatchObject({
        value: 400,
        excluded: true,
      });
      expect(bucketOn(all, '2026-04-25')).toMatchObject({
        value: 400,
        excluded: false,
      });
      // A day with nothing logged is a gap under both, and not "excluded" —
      // there is nothing there to set aside.
      expect(bucketOn(complete, '2026-04-19')).toMatchObject({
        value: null,
        excluded: false,
      });
      expect(bucketOn(all, '2026-04-19')).toMatchObject({
        value: null,
        excluded: false,
      });

      // The headline is averaged over the same day set the bars are.
      expect(caloriesAvg(mapScoped(rows, 'complete'))).toBe(2000);
      expect(caloriesAvg(mapScoped(rows, 'all'))).toBe(1200);
    });

    it('holds week-axis heights too, greying only the fully-partial weeks', () => {
      // A week mixing a complete and a partial day keeps averaging both, in
      // both scopes — the alternative (divide by the in-scope days) is exact
      // against the headline but makes the column jump on a toggle, which
      // reads as the data being unstable. A week with NO complete day is the
      // one the scope actually drops, and that is what greys.
      const weekRows = [
        row({ localDate: '2026-04-20', calories: 2000 }),
        row({ localDate: '2026-04-21', calories: 400 }),
        row({ localDate: '2026-04-13', calories: 300 }),
      ];
      const bucketOn = (scope: 'all' | 'complete', date: string) =>
        mapOverviewRowsToDto({
          rows: weekRows,
          profile: baseProfile,
          requestedRange: '30d',
          resolvedRange: '30d',
          loggedDaysLast30: 3,
          period: {
            startDate: '2026-03-27',
            endDate: '2026-04-25',
            bucketTimezone: 'local',
          },
          dayScope: scope,
          previousCalorieAverages: NO_PREVIOUS,
        })
          .daySeries.series.find((s) => s.metric === 'calories')
          ?.buckets.find((b) => b.startDate <= date && b.endDate >= date);

      // The mixed week: same height either way, counted either way.
      expect(bucketOn('all', '2026-04-20')).toMatchObject({
        value: 1200,
        excluded: false,
      });
      expect(bucketOn('complete', '2026-04-20')).toMatchObject({
        value: 1200,
        excluded: false,
      });
      // The all-partial week: same height, but greyed under 'complete'.
      expect(bucketOn('all', '2026-04-13')).toMatchObject({
        value: 300,
        excluded: false,
      });
      expect(bucketOn('complete', '2026-04-13')).toMatchObject({
        value: 300,
        excluded: true,
      });
    });

    it('legacy (no scope) keeps the safety valve for all-partial periods', () => {
      const overview = mapScoped(
        [
          row({ localDate: '2026-04-24', calories: 400 }),
          row({ localDate: '2026-04-25', calories: 300 }),
        ],
        undefined
      );
      // Valve treats both under-logged days as complete → body still populated.
      expect(caloriesAvg(overview)).toBe(350);
      expect(overview.completeDays).toBe(2);
    });
  });
});
