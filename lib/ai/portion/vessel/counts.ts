import { isPlainRice } from '@/lib/ai/portion/data/rice-bowls';
import type { VesselFamily } from '@/lib/ai/portion/data/vessel-tables';
import { isDiscreteOilIngredient } from '@/lib/domain/nutrition/absorbed-oil';
import type { DishLike } from './envelope';
import {
  normalizeVesselToken,
  resolveVesselFromToken,
  singularWord,
} from './geometry';

const vesselWord = (token: string) => singularWord(normalizeVesselToken(token));

const RICE_BOWL_TOKENS = new Set(['chen', 'bat', 'bowl']);

function riceBowls(dish: DishLike, vesselToken: string): number | null {
  if (!RICE_BOWL_TOKENS.has(vesselWord(vesselToken))) return null;
  if (dish.ingredients.length !== 1) return null;
  const [rice] = dish.ingredients;
  if (
    !isPlainRice([rice.rawName, rice.canonicalName, rice.queryEn, dish.name])
  ) {
    return null;
  }
  return rice.count !== undefined && rice.count > 0 ? rice.count : 1;
}

function dishVesselCount(
  dish: DishLike,
  resolved: { family: VesselFamily }
): number | null {
  const count = dish.dishCount;
  if (!count || !(count.count > 0)) return null;
  return resolveVesselFromToken(count.unitToken)?.family === resolved.family
    ? count.count
    : null;
}

function vesselCount(dish: DishLike, vesselToken: string): number {
  const token = vesselWord(vesselToken);
  const carrying = dish.ingredients.filter(
    (i) =>
      i.count !== undefined &&
      i.count > 0 &&
      vesselWord(i.unitToken ?? '') === token
  );
  if (carrying.length === 0) return 1;
  const ownAmounts = dish.ingredients.some(
    (i) =>
      !carrying.includes(i) &&
      (i.count !== undefined || i.explicitMass !== undefined) &&
      !isDiscreteOilIngredient(i.rawName ?? '')
  );
  if (carrying.length < 2 && ownAmounts) return 1;
  const counts = new Set(carrying.map((i) => i.count as number));
  const [count] = counts;
  return counts.size === 1 ? count : 1;
}

export function vesselServings(
  dish: DishLike,
  token: string,
  resolved: { family: VesselFamily }
): { bowls: boolean; servings: number } {
  const bowls = resolved.family === 'bowl' ? riceBowls(dish, token) : null;
  return {
    bowls: bowls !== null,
    servings:
      bowls ?? dishVesselCount(dish, resolved) ?? vesselCount(dish, token),
  };
}
