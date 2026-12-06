import { describe, expect, it } from 'vitest';
import { chooseRows, energyFits } from '../rows';
import type { DishEstimate } from '../shape';
import { row } from './fixtures';

const estimate = (kcal: number, partGrams: number[]): DishEstimate => ({
  grams: partGrams.reduce((a, b) => a + b, 0),
  kcal,
  p: 0,
  c: 0,
  f: 0,
  partGrams,
});
const match = (...candidates: ReturnType<typeof row>[]) => ({
  ingredientIndex: 0,
  candidates,
});
const ids = (rows: ReturnType<typeof chooseRows>) =>
  rows.map((r) => r?.info.foodCompositionId ?? null);

describe('energyFits', () => {
  it('accepts a row within 1.5x of the model either way', () => {
    expect(energyFits(150, 100)).toBe(true);
    expect(energyFits(67, 100)).toBe(true);
    expect(energyFits(151, 100)).toBe(false);
    expect(energyFits(60, 100)).toBe(false);
  });

  it('judges a near-zero food by the row’s own calories', () => {
    expect(energyFits(4, 2)).toBe(true);
    expect(energyFits(40, 2)).toBe(false);
  });
});

describe('chooseRows, single foods', () => {
  it('keeps the first-ranked row when its energy fits', () => {
    const rows = chooseRows(
      [1],
      [
        match(
          row('rice-cooked', { caloriesKcal: 130 }),
          row('rice-dry', { caloriesKcal: 360 })
        ),
      ],
      [estimate(208, [160])]
    );
    expect(ids(rows)).toEqual(['rice-cooked']);
  });

  it('moves past a wrong-form row to the first one that fits', () => {
    const rows = chooseRows(
      [1],
      [
        match(
          row('drink-powder', { caloriesKcal: 380 }),
          row('sports-drink', { caloriesKcal: 26 })
        ),
      ],
      [estimate(140, [590])]
    );
    expect(ids(rows)).toEqual(['sports-drink']);
  });

  it('ships no row when none fits, has no candidates, or lacks calories', () => {
    expect(
      ids(
        chooseRows(
          [1],
          [match(row('peanuts', { caloriesKcal: 599 }))],
          [estimate(145, [100])]
        )
      )
    ).toEqual([null]);
    expect(ids(chooseRows([1], [match()], [estimate(145, [100])]))).toEqual([
      null,
    ]);
    expect(
      ids(chooseRows([1], [match(row('no-kcal', {}))], [estimate(145, [100])]))
    ).toEqual([null]);
  });
});

describe('chooseRows, mixed dishes', () => {
  const noodles = row('noodles', { caloriesKcal: 110 });
  const beef = row('beef', { caloriesKcal: 200 });
  const dryNoodles = row('noodles-dry', { caloriesKcal: 450 });
  const broth = row('broth', { caloriesKcal: 10 });

  it('keeps every first-ranked row when the sum fits the dish', () => {
    const rows = chooseRows(
      [3],
      [match(noodles), match(beef), match(broth)],
      [estimate(460, [200, 70, 330])]
    );
    expect(ids(rows)).toEqual(['noodles', 'beef', 'broth']);
  });

  it('moves one part to a lower-ranked row when that fixes the sum', () => {
    const rows = chooseRows(
      [3],
      [match(dryNoodles, noodles), match(beef), match(broth)],
      [estimate(400, [200, 70, 330])]
    );
    expect(ids(rows)).toEqual(['noodles', 'beef', 'broth']);
  });

  it('ships one part without a row when no lower rank fixes it', () => {
    const rows = chooseRows(
      [3],
      [match(dryNoodles), match(beef), match(broth)],
      [estimate(400, [200, 70, 330])]
    );
    expect(ids(rows)).toEqual([null, 'beef', 'broth']);
  });

  it('ships no rows when nothing brings the sum near the dish', () => {
    const rows = chooseRows(
      [2],
      [
        match(row('oil', { caloriesKcal: 884 })),
        match(row('butter', { caloriesKcal: 717 })),
      ],
      [estimate(100, [200, 200])]
    );
    expect(ids(rows)).toEqual([null, null]);
  });

  it('drops the part furthest off when the dish has almost no calories', () => {
    const rows = chooseRows(
      [2],
      [
        match(row('lemon', { caloriesKcal: 5 })),
        match(row('syrup', { caloriesKcal: 22 })),
      ],
      [estimate(0, [100, 100])]
    );
    expect(ids(rows)).toEqual(['lemon', null]);
  });

  it('walks dishes in order across the flat match list', () => {
    const rows = chooseRows(
      [1, 2],
      [match(noodles), match(beef), match(broth)],
      [estimate(220, [200]), estimate(175, [70, 330])]
    );
    expect(ids(rows)).toEqual(['noodles', 'beef', 'broth']);
  });
});
