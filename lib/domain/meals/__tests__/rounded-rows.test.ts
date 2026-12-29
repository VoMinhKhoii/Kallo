import { describe, expect, it } from 'vitest';
import {
  MACRO_KEYS,
  roundRowsToTotal,
  roundToTotal,
  sumOfRounded,
} from '@/lib/domain/meals/rounded-rows';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sum = (values: (number | null)[]) =>
  values.reduce<number>((acc, v) => acc + (v ?? 0), 0);

describe('roundToTotal', () => {
  it('fixes the TC7 card: rows read 458 under a 459 total', () => {
    const kcal = [121.4, 291.3, 46.4];
    expect(kcal.map(Math.round)).toEqual([121, 291, 46]);
    expect(roundToTotal(kcal, sum(kcal))).toEqual([122, 291, 46]);
  });

  it('gives the fat remainder to the largest fractions', () => {
    const fat = [8.4, 8.3, 7.8];
    expect(Math.round(sum(fat))).toBe(25);
    expect(roundToTotal(fat, sum(fat))).toEqual([9, 8, 8]);
  });

  it('breaks equal fractions by row order', () => {
    expect(roundToTotal([1.5, 1.5, 1.5], 4.5)).toEqual([2, 2, 1]);
    expect(roundToTotal([46.4, 121.4], 167.8)).toEqual([47, 121]);
  });

  it('ignores float noise on a .5 boundary', () => {
    expect(roundToTotal([0.1 + 0.2 + 2.2, 2.5], 5)).toEqual([3, 2]);
    expect(roundToTotal([2.5, 0.1 + 0.2 + 2.2], 5)).toEqual([3, 2]);
  });

  it('keeps unknown rows unknown and allocates across the rest', () => {
    expect(roundToTotal([null, 1.6, 1.6], 3.2)).toEqual([null, 2, 1]);
  });

  it('rounds each row on its own when the total is unknown', () => {
    expect(roundToTotal([1.6, 1.6], null)).toEqual([2, 2]);
  });

  it('rounds each row on its own when the total is not their sum', () => {
    expect(roundToTotal([10.2, 20.2], 50)).toEqual([10, 20]);
    expect(roundToTotal([10.2, 20.2], 10)).toEqual([10, 20]);
  });

  it('property: rows sum to the shown total and move by under 1', () => {
    const random = mulberry32(20261213);
    for (let run = 0; run < 5000; run++) {
      const count = 1 + Math.floor(random() * 12);
      const scale = random() < 0.5 ? 60 : 900;
      const values = Array.from({ length: count }, () =>
        random() < 0.1
          ? Math.round(random() * scale * 2) / 2
          : Math.round(random() * scale * 10) / 10
      );
      const total = sum(values);
      const rounded = roundToTotal(values, total);
      expect(sum(rounded)).toBe(Math.round(total));
      rounded.forEach((value, i) => {
        expect(Number.isInteger(value)).toBe(true);
        expect(Math.abs((value ?? 0) - values[i])).toBeLessThan(1);
      });
      expect(roundToTotal(values, total)).toEqual(rounded);
    }
  });
});

describe('roundRowsToTotal', () => {
  it('rounds every macro to its own total, calories included', () => {
    const rows = [
      { calories: 121.4, protein: 10.5, carbs: 3.3, fat: 8.4 },
      { calories: 291.3, protein: 20.5, carbs: 30.3, fat: 8.3 },
      { calories: 46.4, protein: 1.2, carbs: 5.4, fat: 7.8 },
    ];
    const total = {
      calories: 459.1,
      protein: 32.2,
      carbs: 39,
      fat: 24.5,
    };
    const shown = roundRowsToTotal(rows, total, MACRO_KEYS);
    for (const key of MACRO_KEYS) {
      expect(sum(shown.map((row) => row[key]))).toBe(Math.round(total[key]));
    }
    expect(rows[0].calories).toBe(121.4);
  });
});

describe('sumOfRounded', () => {
  it('adds the figures each meal shows, not the rounded precise sum', () => {
    expect(Math.round(300.4 * 3)).toBe(901);
    expect(sumOfRounded([300.4, 300.4, 300.4])).toBe(900);
  });

  it('skips unknown meals and stays unknown when none is known', () => {
    expect(sumOfRounded([2.6, null, 1.5])).toBe(5);
    expect(sumOfRounded([null, null])).toBeNull();
    expect(sumOfRounded([])).toBeNull();
  });
});
