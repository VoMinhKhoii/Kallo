import type {
  DecomposedIngredientV2,
  MealDecompositionV2,
} from '@/lib/ai/pipeline/contracts/schemas/decomposition-v2';
import { pinOnePartDishWeights } from '@/lib/ai/pipeline/grounded/decomposition';
import { holdCaloriesToText } from '@/lib/ai/pipeline/grounded/text-checks/calories';
import {
  holdNamesToEnglish,
  holdWeighStateToDescription,
} from '@/lib/ai/pipeline/grounded/text-checks/described';
import { holdDishCountsToText } from '@/lib/ai/pipeline/grounded/text-checks/dish-count';
import { near } from '@/lib/ai/pipeline/grounded/text-checks/typed-amounts';
import { holdWeightsToText } from '@/lib/ai/pipeline/grounded/text-checks/weights';
import { isSoupDish } from '@/lib/ai/portion/vessel/envelope';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import type { SingleCallAnswer, SingleCallDish } from './schema';
import { readTypedAmount } from './typed-amount';

export interface PartEstimate {
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  adjusted: boolean;
}

export interface DishEstimate extends PartEstimate {
  parts: PartEstimate[];
}

export interface ShapedAnswer {
  decomposition: MealDecompositionV2;
  estimates: DishEstimate[];
}

type Dish = MealDecompositionV2['mealItems'][number];
type OutputLanguage = 'en' | 'vi' | undefined;

const VIETNAMESE_LETTER =
  /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i;
const RAW_WEIGHED =
  /(?<!\p{L})(?:raw|uncooked|dry|sống|chưa nấu|khô)(?!\p{L})/iu;
const MAX_VESSEL_TOKEN = 16;
const MAX_UNIT_TOKEN = 24;

function shapeDish(
  dish: SingleCallDish,
  mealText: string,
  outputLanguage: OutputLanguage
): Dish {
  const facts = readTypedAmount(dish, mealText);
  const parts = dish.parts.filter((part) => part.n.trim());
  const single = parts.length === 0;
  const counted = facts.count !== null;
  const unit = facts.unitWord?.slice(0, MAX_UNIT_TOKEN) ?? null;
  const vietnamese = (name: string, en: string) =>
    outputLanguage === 'vi' || VIETNAMESE_LETTER.test(name.normalize('NFC'))
      ? name
      : en;
  const query = (name: string, en: string) => en.trim() || name;
  const typedVessel = facts.vessel;
  const nothingTyped = !facts.vessel && facts.grams === null && !facts.unitWord;
  const soupBowl =
    nothingTyped &&
    isSoupDish(
      dish.n,
      parts.flatMap((part) => [part.n, part.en])
    )
      ? outputLanguage === 'vi'
        ? 'tô'
        : 'bowl'
      : null;
  const vesselToken = (typedVessel ?? soupBowl)?.slice(0, MAX_VESSEL_TOKEN);
  const en = query(dish.n, dish.en);
  const ingredients: DecomposedIngredientV2[] = single
    ? [
        {
          rawName: dish.n,
          canonicalName: en,
          queryEn: en,
          nameVi: vietnamese(dish.n, en),
          ...(counted && facts.count !== null
            ? { count: facts.count, ...(unit ? { unitToken: unit } : {}) }
            : {}),
          ...(facts.grams
            ? { explicitMass: { grams: facts.grams, basis: 'unknown' } }
            : {}),
          ...(facts.grams && RAW_WEIGHED.test(en)
            ? { stateHint: 'raw_weight' }
            : {}),
        },
      ]
    : parts.map((part) => {
        const partEn = query(part.n, part.en);
        return {
          rawName: part.n,
          canonicalName: partEn,
          queryEn: partEn,
          nameVi: vietnamese(part.n, partEn),
        };
      });
  return {
    name: dish.n,
    cookingMethod: dish.how.trim() || 'as served',
    ...(vesselToken ? { vesselToken } : {}),
    ...(facts.size ? { vesselSize: facts.size } : {}),
    dishCount:
      (!single || soupBowl) &&
      counted &&
      facts.count !== null &&
      (unit || soupBowl)
        ? { count: facts.count, unitToken: unit ?? (soupBowl as string) }
        : null,
    ...(!single && facts.grams ? { servedMassG: facts.grams } : {}),
    ...(facts.kcal ? { statedKcal: facts.kcal } : {}),
    ingredients,
  };
}

export function shapeAnswer(
  answer: SingleCallAnswer,
  mealText: string,
  outputLanguage: OutputLanguage
): ShapedAnswer {
  const dishes = answer.dishes.filter((dish) => dish.n.trim());
  return {
    decomposition: {
      isFood: answer.isFood,
      mealSlot: answer.mealSlot,
      mealItems: dishes.map((dish) =>
        shapeDish(dish, mealText, outputLanguage)
      ),
    },
    estimates: dishes.map((dish) => {
      const parts = dish.parts.filter((part) => part.n.trim());
      return {
        grams: dish.grams,
        kcal: dish.kcal,
        p: dish.p,
        c: dish.c,
        f: dish.f,
        adjusted: dish.adj,
        parts:
          parts.length === 0
            ? [
                {
                  grams: dish.grams,
                  kcal: dish.kcal,
                  p: dish.p,
                  c: dish.c,
                  f: dish.f,
                  adjusted: dish.adj,
                },
              ]
            : parts.map((part) => ({
                grams: Math.max(0, part.g),
                kcal: Math.max(0, part.k),
                p: Math.max(0, part.p),
                c: Math.max(0, part.c),
                f: Math.max(0, part.f),
                adjusted: part.adj || (dish.adj && !parts.some((p) => p.adj)),
              })),
      };
    }),
  };
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

function lockTypedWeights(dish: Dish, estimate: DishEstimate): void {
  const typed = dish.ingredients.map((ing) => ing.explicitMass?.grams ?? null);
  const served = dish.servedMassG ?? null;
  if (served === null && typed.every((grams) => grams === null)) return;
  const originalGrams = estimate.parts.map((part) => part.grams);
  typed.forEach((grams, at) => {
    if (grams !== null) estimate.parts[at].grams = grams;
  });
  const fixed = sum(typed.map((grams) => grams ?? 0));
  const free = sum(estimate.parts.map((part) => part.grams)) - fixed;
  if (served !== null && free > 0 && served > fixed) {
    const factor = (served - fixed) / free;
    estimate.parts.forEach((part, at) => {
      if (typed[at] === null) part.grams *= factor;
    });
  }
  estimate.parts.forEach((part, at) => {
    const factor = originalGrams[at] > 0 ? part.grams / originalGrams[at] : 0;
    for (const field of ['kcal', 'p', 'c', 'f'] as const) part[field] *= factor;
  });
  const locked = sum(estimate.parts.map((part) => part.grams));
  if (estimate.grams > 0 && !near(estimate.grams, locked)) {
    const factor = locked / estimate.grams;
    estimate.kcal *= factor;
    estimate.p *= factor;
    estimate.c *= factor;
    estimate.f *= factor;
  }
  estimate.grams = locked;
}

function holdDishWeightsToText(
  decomposition: MealDecompositionV2,
  mealText: string
): void {
  const served = decomposition.mealItems.map((dish) =>
    dish.ingredients.length > 1 ? (dish.servedMassG ?? null) : null
  );
  holdWeightsToText(decomposition, mealText);
  decomposition.mealItems.forEach((dish, at) => {
    const weight = served[at];
    if (weight === null) return;
    const movedToPart = dish.ingredients.some((part) => part.explicitMass);
    if (dish.servedMassG === undefined && !movedToPart) return;
    for (const part of dish.ingredients) delete part.explicitMass;
    dish.servedMassG = weight;
  });
}

function holdCaloriesWithoutCounts(
  decomposition: MealDecompositionV2,
  mealText: string
): void {
  const uncounted = structuredClone(decomposition);
  for (const dish of uncounted.mealItems) {
    dish.dishCount = null;
    for (const ingredient of dish.ingredients) {
      delete ingredient.count;
      delete ingredient.unitToken;
    }
  }
  holdCaloriesToText(uncounted, mealText);
  decomposition.mealItems.forEach((dish, at) => {
    const held = uncounted.mealItems[at];
    if (held.statedKcal === undefined) delete dish.statedKcal;
    else dish.statedKcal = held.statedKcal;
    dish.ingredients.forEach((ingredient, part) => {
      const kcal = held.ingredients[part]?.statedKcal;
      if (kcal === undefined) delete ingredient.statedKcal;
      else ingredient.statedKcal = kcal;
    });
  });
}

export function holdAnswerToText(
  shaped: ShapedAnswer,
  mealText: string,
  outputLanguage: OutputLanguage
): void {
  const { decomposition } = shaped;
  holdDishCountsToText(decomposition, mealText);
  holdDishWeightsToText(decomposition, mealText);
  holdCaloriesWithoutCounts(decomposition, mealText);
  holdWeighStateToDescription(decomposition);
  if (outputLanguage === 'en') holdNamesToEnglish(decomposition, mealText);
  for (const dish of decomposition.mealItems) {
    dish.name = capitalizeFirst(dish.name);
    for (const ingredient of dish.ingredients) {
      ingredient.rawName = capitalizeFirst(ingredient.rawName);
      ingredient.canonicalName = capitalizeFirst(ingredient.canonicalName);
    }
  }
  pinOnePartDishWeights(decomposition);
  decomposition.mealItems.forEach((dish, at) => {
    lockTypedWeights(dish, shaped.estimates[at]);
  });
}
