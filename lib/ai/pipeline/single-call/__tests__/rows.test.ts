import { describe, expect, it } from 'vitest';
import { chooseRow, withinBand } from '../rows';
import type { PartEstimate } from '../shape';
import { row } from './fixtures';

const part: PartEstimate = {
  grams: 100,
  kcal: 200,
  p: 20,
  c: 10,
  f: 8,
  adjusted: false,
};
const base = { caloriesKcal: 200, proteinG: 20, carbohydrateG: 10, fatG: 8 };

describe('withinBand', () => {
  it.each([
    [150, 100, true],
    [67, 100, true],
    [151, 100, false],
    [60, 100, false],
    [4, 2, true],
    [40, 2, false],
    [10, 0, true],
    [11, 0, false],
  ])('compares %s with %s', (a, b, expected) => {
    expect(withinBand(a as number, b as number, 1.5, 10)).toBe(expected);
  });
});

describe('chooseRow', () => {
  it.each([
    ['ordinary match', false, base, 1],
    ['wide band', false, { ...base, proteinG: 26 }, 1],
    ['marked mismatch', true, { ...base, proteinG: 26 }, 2],
    ['marked match', true, { ...base, proteinG: 22 }, 1],
    ['macro mismatch', false, { ...base, fatG: 14 }, 2],
    [
      'zero slack',
      true,
      { caloriesKcal: 10, proteinG: 2, carbohydrateG: 2, fatG: 2 },
      2,
    ],
  ] as const)('%s', (_, adjusted, nutrients, tier) => {
    const candidate = row('base', nutrients);
    expect(chooseRow({ ...part, adjusted }, [candidate])).toEqual({
      tier,
      row: candidate,
    });
  });

  it('keeps the model when no row passed identity', () => {
    expect(chooseRow(part, [])).toEqual({ tier: 3, row: null });
  });

  it('uses absolute slack for near-zero parts, including marked parts', () => {
    const zero = { grams: 100, kcal: 0, p: 0, c: 0, f: 0, adjusted: true };
    expect(
      chooseRow(zero, [
        row('tiny', {
          caloriesKcal: 10,
          proteinG: 2,
          carbohydrateG: 2,
          fatG: 2,
        }),
      ]).tier
    ).toBe(1);
  });

  it('uses all four numbers in the distance, rather than retrieval order or calories alone', () => {
    const first = row('first', { ...base, caloriesKcal: 201, fatG: 11 });
    const nearest = row('nearest', { ...base, caloriesKcal: 205 });
    expect(chooseRow(part, [first, nearest])).toEqual({
      tier: 1,
      row: nearest,
    });
    const far = row('far', { ...base, proteinG: 60 });
    const close = row('close', { ...base, proteinG: 40 });
    expect(chooseRow(part, [far, close])).toEqual({ tier: 2, row: close });
  });

  it('prefers a qualifying row over a closer nonqualifying row', () => {
    const fails = row('fails', { ...base, carbohydrateG: 0 });
    const fits = row('fits', { ...base, caloriesKcal: 260 });
    expect(chooseRow(part, [fails, fits])).toEqual({ tier: 1, row: fits });
  });

  it('keeps retrieval order on equal weighted distances', () => {
    const a = row('a', { ...base, caloriesKcal: 199 });
    const b = row('b', { ...base, caloriesKcal: 201 });
    expect(chooseRow(part, [a, b]).row).toBe(a);
  });

  it('judges parts independently even when their dish totals agree', () => {
    expect(
      [
        chooseRow(part, [row('oil', { caloriesKcal: 884 })]),
        chooseRow({ ...part, kcal: 884 }, [row('oil', { caloriesKcal: 884 })]),
      ].map((x) => x.tier)
    ).toEqual([2, 2]);
  });

  it.each(['caloriesKcal', 'proteinG', 'carbohydrateG', 'fatG'] as const)(
    'keeps model macros when %s is missing even inside absolute slack',
    (key) => {
      const tiny = { ...part, kcal: 8, p: 1, c: 1, f: 0 };
      const values = {
        caloriesKcal: 8,
        proteinG: 1,
        carbohydrateG: 1,
        fatG: 0,
      };
      const incomplete = row('incomplete', { ...values, [key]: null });
      const complete = row('complete', values);
      expect(chooseRow(tiny, [incomplete])).toEqual({
        tier: 2,
        row: incomplete,
      });
      expect(chooseRow(tiny, [incomplete, complete])).toEqual({
        tier: 1,
        row: complete,
      });
    }
  );
});
