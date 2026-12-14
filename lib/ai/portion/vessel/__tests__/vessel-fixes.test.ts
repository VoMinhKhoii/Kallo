import { describe, expect, it } from 'vitest';
import {
  NULL_BOUNDED_NUTRITION,
  NULL_NUTRITION_VALUES,
} from '@/lib/ai/__fixtures__/test-helpers';
import { riceBowlFor } from '@/lib/ai/portion/data/rice-bowls';
import type { PipelineMealItem } from '@/lib/ai/types/result';
import {
  attachVesselToMealItems,
  type DishLike,
  resolveVesselEnvelope,
} from '../envelope';
import { containerAnchorG } from '../geometry';
import type { ContainerVessel } from '../types';

const dish = (
  name: string,
  vesselToken: string,
  overrides: Partial<DishLike> = {}
): DishLike => ({
  name,
  vesselToken,
  ingredients: [{ rawName: name }],
  ...overrides,
});

describe('cup vessels', () => {
  it.each([
    'Cereal',
    'Rice',
    'Yogurt',
    'Cake',
    'Bột sữa',
    'Chicken in milk sauce',
  ])('gives no drink picker to %s', (name) => {
    expect(resolveVesselEnvelope(dish(name, 'cup'))).toBeNull();
  });
  it.each([
    'Iced latte',
    'Cappuccino',
    'Bạc xỉu',
    'Matcha đá xay',
    'Coke',
    'Kombucha',
    'Energy drink',
    'Milk',
    'Sữa bò',
    'Orange juice',
    'Black coffee',
    'Trà sữa',
    'Nước cam',
    'Water',
    'Beer',
  ])('keeps the cup for %s', (name) => {
    expect(resolveVesselEnvelope(dish(name, 'cup'))?.dishClass).toBe('drink');
  });
  it('can identify a liquid by its row group when the name is unfamiliar', () => {
    expect(
      resolveVesselEnvelope(
        dish('Ayran', 'cup', {
          ingredients: [{ rawName: 'Ayran', foodGroupEn: 'Beverages' }],
        })
      )?.family
    ).toBe('cup');
  });
  it('keeps the count on a dry cup measure without a vessel', () => {
    const cereal = dish('Cereal', 'cups', {
      ingredients: [{ rawName: 'Cereal', count: 2, unitToken: 'cups' }],
    });
    expect(resolveVesselEnvelope(cereal)).toBeNull();
    expect(cereal.ingredients[0].count).toBe(2);
  });
});

describe('container tier from final grams', () => {
  it.each([
    ['Phở bò', 'tô', 650, 3],
    ['Cơm tấm sườn bì chả', 'dĩa', 520, 3],
    ['Oatmeal', 'bowl', 250, 1],
    ['Trà sữa', 'ly', 500, 4],
  ])('selects the nearest tier for %s', (name, token, grams, tier) => {
    expect(
      resolveVesselEnvelope(
        dish(name as string, token as string),
        undefined,
        grams as number
      )?.tier
    ).toBe(tier);
  });
  it('accounts for the count and preserves an explicit size', () => {
    const ramen = dish('Ramen', 'bowls', {
      dishCount: { count: 2, unitToken: 'bowls' },
    });
    expect(resolveVesselEnvelope(ramen, undefined, 1300)?.tier).toBe(3);
    expect(
      resolveVesselEnvelope(
        dish('Chicken noodle soup', 'bowl', { vesselSize: 'large' }),
        undefined,
        500
      )?.tier
    ).toBe(3);
  });
  it('updates the live two-call vessel after assembly when final grams are available', () => {
    const source = dish('Phở bò', 'tô');
    const item = {
      name: source.name,
      ingredients: [{ ingredientName: 'beef noodles', estimatedGrams: 650 }],
      boundedNutrition: NULL_BOUNDED_NUTRITION,
      displayedNutrition: NULL_NUTRITION_VALUES,
    } as PipelineMealItem;
    attachVesselToMealItems([item], [source], [resolveVesselEnvelope(source)]);
    expect(item.vessel?.tier).toBe(3);
    expect(item.ingredients[0].estimatedGrams).toBe(650);
  });
});

describe('rice bowl anchors', () => {
  it.each([
    ['VN', [120, 180, 300, 420]],
    ['US', [160, 240, 400, 560]],
  ] as const)('scales every tier from the %s bowl', (country, anchors) => {
    const vessel: ContainerVessel = {
      family: 'bowl',
      tier: 1,
      dishClass: 'solid',
      smallBowlG: riceBowlFor({ countryOfOrigin: country }).mid,
    };
    expect(
      ([1, 2, 3, 4] as const).map((tier) => containerAnchorG(vessel, tier))
    ).toEqual(anchors);
    expect(containerAnchorG({ ...vessel, count: 1.5 }, 4)).toBe(
      anchors[3] * 1.5
    );
  });
  it.each([
    ['VN', 'small', 80],
    ['VN', 'large', 160],
    ['US', 'small', 110],
    ['US', 'large', 210],
  ] as const)('uses the %s %s bowl band endpoint', (country, size, grams) => {
    const envelope = resolveVesselEnvelope(
      dish('Rice', 'bowl', { vesselSize: size }),
      riceBowlFor({ countryOfOrigin: country }),
      120
    );
    expect(envelope).toMatchObject({ smallBowlG: grams, midG: grams, tier: 1 });
  });
});

describe('rice envelope tier consistency', () => {
  it('returns the nearest rice anchor as its midpoint', () => {
    const envelope = resolveVesselEnvelope(
      dish('Rice', 'bowl'),
      riceBowlFor({ countryOfOrigin: 'VN' }),
      180
    );
    expect(envelope).toMatchObject({ tier: 2, midG: 180, smallBowlG: 120 });
  });
});
