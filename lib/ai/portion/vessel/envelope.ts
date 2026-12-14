import { riceBowlFor } from '@/lib/ai/portion/data/rice-bowls';
import {
  type DishClass,
  VESSEL_FAMILIES,
  type VesselFamily,
  type VesselTier,
} from '@/lib/ai/portion/data/vessel-tables';
import type { GramsBand } from '@/lib/ai/portion/types';
import {
  containerAnchorG,
  guardBandG,
  isSmallBowlG,
  midG,
  normalizeVesselToken,
  resolveVesselFromToken,
} from '@/lib/ai/portion/vessel/geometry';
import { resolvePieceVessel } from '@/lib/ai/portion/vessel/piece';
import type { ContainerVessel } from '@/lib/ai/portion/vessel/types';
import type { PipelineMealItem } from '@/lib/ai/types/result';
import { vesselServings } from './counts';

export interface DishLike {
  name: string;
  cookingMethod?: string;
  vesselToken?: string;
  vesselSize?: 'small' | 'medium' | 'large';
  /** How many of the whole dish ("2 tô phở" → 2 tô), when Call 1 counted it. */
  dishCount?: { count: number; unitToken: string } | null;
  ingredients: Array<{
    rawName?: string;
    canonicalName?: string;
    queryEn?: string;
    count?: number;
    unitToken?: string;
    explicitMass?: { grams: number };
    foodGroupEn?: string;
  }>;
}

export interface VesselEnvelope {
  family: Extract<VesselFamily, 'bowl' | 'plate' | 'cup'>;
  tier: VesselTier;
  dishClass: DishClass;
  token: string;
  vesselMl: number;
  guardG: { low: number; high: number };
  midG: number;
  /** How many of the vessel the dish is (`guardG` and `midG` cover them all). */
  servings: number;
  /** Grams in ONE bowl of this food, when it is plain rice: the user's
   *  country's rice bowl, which the picker shows instead of the bowl's
   *  geometry. */
  smallBowlG?: number;
}

const SOUP_INGREDIENT = /nước dùng|nước lèo|nước súp|canh|súp|broth|stock/i;
const SOUP_METHOD = /ninh|nấu canh/i;
// `mì gói` and friends are listed explicitly rather than as a bare `mì`: the
// bare form also covers dry-tossed dishes (mì xào, mì khô) that are NOT soup,
// while an instant-noodle bowl essentially always is. Without these, "1 tô mì
// gói" classified `solid` and got a dense-food gram band for what is mostly
// broth — the same tier a bowl of phở correctly avoids.
const SOUP_DISH =
  /phở|pho\b|bún bò|bún riêu|hủ tiếu|miến|bánh canh|cháo|mì gói|mì tôm|mì ăn liền|mi goi|mi tom|mi an lien|instant noodle|ramen|udon|soba|noodle soup|soup|congee|laksa|malatang/i;
const AIRY_DISH = /gỏi|nộm|salad|rau trộn/i;
const LARGE_BOWL_DISH = /ramen|donburi|malatang|lẩu mini/i;

/** `words` as whole words: "kho" never matches "khoai". Test NFC text. */
function wordsPattern(words: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}])`, 'iu');
}

const nfc = (text: string | undefined) => (text ?? '').normalize('NFC');

// A braise or curry is meat or fish in a little sauce eaten over rice, not a
// broth left in the bowl, even when Call 1 lists a stock among its parts.
const BRAISE_DISH = wordsPattern(
  'kho|cà ri|cari|curry|stew|rendang|ragu|ragout|braised?|goulash'
);
// In the North a "bát" holds noodle soup as well as rice: "1 bát phở" is a
// noodle bowl, not a rice bowl. "bánh mì" is bread, not noodles.
const NOODLE_SOUP = wordsPattern(
  'phở|pho|bún|miến|hủ tiếu|bánh canh|(?<!bánh\\s)mì|noodles?|ramen|udon|soba'
);
const NAMED_SOUP = wordsPattern('soup|súp|laksa|canh|lẩu|hotpot');
const NOT_SERVED_AS_SOUP = wordsPattern(
  'xào|chiên|trộn|cuốn|khô|stir-fried|fried|dry'
);
const SOUP_DISH_WORDS = wordsPattern(`(?:${SOUP_DISH.source})s?`);
const SOUP_PART_WORDS = wordsPattern(`(?:${SOUP_INGREDIENT.source})s?`);

export function isSoupDish(name: string, partNames: string[]): boolean {
  const text = nfc(name);
  if (NOT_SERVED_AS_SOUP.test(text)) return false;
  return (
    SOUP_DISH_WORDS.test(text) ||
    NAMED_SOUP.test(text) ||
    partNames.some((part) => SOUP_PART_WORDS.test(nfc(part)))
  );
}
// A milk tea or bubble tea is sold in a 500 ml cup at its smallest size.
const LARGE_CUP_DRINK = wordsPattern(
  'trà sữa|tra sua|milk ?tea|bubble tea|boba|trân châu'
);
const DRINK_WORDS = wordsPattern(
  'milk|tea|coffee|latte|cappuccino|espresso|americano|macchiato|mocha|frapp[eé]|frappuccino|matcha|juice|water|beer|wine|cider|cocktail|soda|cola|coke|pepsi|sprite|kombucha|kefir|smoothie|shake|lemonade|cocoa|cacao|drink|beverage|sữa|trà|cà phê|bạc xỉu|nước|bia|rượu|sinh tố'
);
const FOOD_IN_CUP = wordsPattern(
  'noodles?|ramen|soup|súp|cháo|rice|cơm|cakes?|yogurt|granola|oatmeal|cereal|bột|powder|sauce'
);
const DRINK_GROUP = /beverages?|milk and milk products/i;

function isLiquid(dish: DishLike): boolean {
  const names = [
    dish.name,
    ...(dish.ingredients.length === 1
      ? dish.ingredients.flatMap((i) => [
          i.rawName ?? '',
          i.canonicalName ?? '',
          i.queryEn ?? '',
        ])
      : []),
  ].map(nfc);
  if (names.some((name) => FOOD_IN_CUP.test(name))) return false;
  return (
    names.some((name) => DRINK_WORDS.test(name)) ||
    dish.ingredients.some(
      (i) =>
        DRINK_GROUP.test(i.foodGroupEn ?? '') &&
        !wordsPattern('egg|cheese|butter|cream|trứng|phô mai|bơ').test(
          names.join(' ')
        )
    )
  );
}
const SOUP_IN_CUP = /mì|noodle|ramen|soup|súp|cháo/i;

export function classifyDishClass(
  dish: DishLike,
  vesselFamily: VesselFamily
): DishClass {
  if (vesselFamily === 'cup' && isLiquid(dish)) return 'drink';
  // A braise in noodle soup ("hủ tiếu bò kho", "curry laksa") stays soup.
  const name = nfc(dish.name);
  if (
    (BRAISE_DISH.test(name) || BRAISE_DISH.test(nfc(dish.cookingMethod))) &&
    !NOODLE_SOUP.test(name) &&
    !NAMED_SOUP.test(name)
  ) {
    return 'solid';
  }

  const hasSoupIngredient = dish.ingredients.some((ingredient) =>
    SOUP_INGREDIENT.test(
      `${ingredient.rawName ?? ''} ${ingredient.canonicalName ?? ''}`
    )
  );
  if (
    hasSoupIngredient ||
    SOUP_METHOD.test(dish.cookingMethod ?? '') ||
    SOUP_DISH.test(dish.name) ||
    (vesselFamily === 'cup' && SOUP_IN_CUP.test(dish.name))
  ) {
    return 'soup';
  }
  if (AIRY_DISH.test(dish.name)) return 'airy';
  return 'solid';
}

/**
 * The container word for this dish, whether Call 1 put it on the dish or on the
 * ingredient.
 *
 * The prompt asks for BOTH on a single-ingredient dish quantified by a vessel
 * ("1 chén cơm" → ingredient `count`+`unitToken` AND meal-item `vesselToken`),
 * and the model does not always comply: for "3 piece of salmon + 2 steaks +
 * 1 cup of milk + 1 plate of spaghetti" it emitted `vesselToken: "plate"` on
 * the spaghetti but put the milk's "cup" only on the ingredient. Milk then fell
 * through BOTH resolvers — not a dish vessel, and "cup" is not a piece token —
 * so a plainly-quantified drink got no portion affordance at all.
 *
 * Deriving it here makes the outcome independent of which slot the model
 * chose. Restricted to a SINGLE-ingredient dish on purpose: in a composed dish
 * one ingredient measured in cups ("phở with a cup of broth") says nothing
 * about what the dish was served in.
 *
 * And to a single SERVING: "3 cups of milk" stays a plain counted food that
 * Call 2 sizes from its count, as it did before the band followed a dish
 * vessel's count (`vesselCount`). Promoting it as well is a separate change.
 */
function dishVesselToken(dish: DishLike): string | undefined {
  if (dish.vesselToken) return dish.vesselToken;
  if (dish.ingredients.length !== 1) return undefined;
  const { unitToken: token, count } = dish.ingredients[0];
  if (count !== undefined && count > 1) return undefined;
  // Only a real container word — `resolveVesselFromToken` rejects piece and
  // mass units, so "2 steaks" can never become a vessel this way.
  return token && resolveVesselFromToken(token) ? token : undefined;
}

/**
 * The tier for this dish's vessel word and size. A bát of noodle soup and a
 * cup of milk tea sit one tier above the word's own (a typed size still moves
 * them); a ramen bowl with no size typed is a large bowl.
 */
function dishTier(
  dish: DishLike,
  vesselToken: string,
  resolved: { family: VesselFamily; tier: VesselTier },
  dishClass: DishClass
): VesselTier {
  if (
    resolved.family === 'bowl' &&
    dish.vesselSize === undefined &&
    LARGE_BOWL_DISH.test(dish.name)
  ) {
    return 3;
  }
  const name = nfc(dish.name);
  const upOne =
    (resolved.family === 'bowl' &&
      dishClass === 'soup' &&
      normalizeVesselToken(vesselToken) === 'bat' &&
      NOODLE_SOUP.test(name)) ||
    (resolved.family === 'cup' && LARGE_CUP_DRINK.test(name));
  return upOne ? (Math.min(4, resolved.tier + 1) as VesselTier) : resolved.tier;
}

function nearestContainerTier(
  vessel: ContainerVessel,
  grams: number
): VesselTier {
  if (!(grams > 0)) return vessel.tier;
  const tiers: VesselTier[] = [1, 2, 3, 4];
  return tiers.reduce(
    (best, tier) =>
      Math.abs(containerAnchorG(vessel, tier) - grams) <
      Math.abs(containerAnchorG(vessel, best) - grams)
        ? tier
        : best,
    1
  );
}

export function resolveVesselEnvelope(
  dish: DishLike,
  riceBowl: GramsBand = riceBowlFor({}),
  grams?: number
): VesselEnvelope | null {
  const vesselToken = dishVesselToken(dish);
  if (
    !vesselToken ||
    dish.ingredients.some((ingredient) => ingredient.count === 0)
  ) {
    return null;
  }

  const resolved = resolveVesselFromToken(vesselToken, dish.vesselSize);
  if (!resolved) return null;

  const { bowls, servings } = vesselServings(dish, vesselToken, resolved);
  // A bowl of rice is a small bowl whatever the word: "a bowl of rice" is a
  // rice bowl, not the medium noodle bowl a bare "bowl" defaults to.
  const dishClass = classifyDishClass(dish, resolved.family);
  if (resolved.family === 'cup' && dishClass !== 'drink') return null;
  const riceMid =
    dish.vesselSize === 'small'
      ? riceBowl.low
      : dish.vesselSize === 'large'
        ? riceBowl.high
        : riceBowl.mid;
  let tier: VesselTier = bowls
    ? 1
    : dishTier(dish, vesselToken, resolved, dishClass);
  // Every band describes one vessel; the dish is that many of them.
  if (dish.vesselSize === undefined && grams !== undefined && grams > 0) {
    tier = nearestContainerTier(
      {
        family: resolved.family,
        tier,
        dishClass,
        count: servings,
        ...(bowls ? { smallBowlG: riceMid } : {}),
      },
      grams
    );
  }
  const oneVessel: GramsBand = bowls
    ? riceBowl
    : {
        ...guardBandG(resolved.family, tier, dishClass),
        mid: midG(resolved.family, tier, dishClass),
      };
  const scale = (g: number) => Math.round(g * servings);

  return {
    family: resolved.family,
    tier,
    dishClass,
    token: vesselToken,
    vesselMl: VESSEL_FAMILIES[resolved.family].tiers[tier].ml,
    guardG: { low: scale(oneVessel.low), high: scale(oneVessel.high) },
    midG: bowls
      ? Math.round(
          containerAnchorG(
            {
              family: resolved.family,
              tier,
              dishClass,
              count: servings,
              smallBowlG: riceMid,
            },
            tier
          )
        )
      : scale(oneVessel.mid),
    servings,
    // One bowl's grams: the picker multiplies it by the vessel's count, so
    // half a bowl and two bowls both read in whole rice bowls.
    ...(bowls && isSmallBowlG(riceMid) ? { smallBowlG: riceMid } : {}),
  };
}

export function attachVesselToMealItems(
  mealItems: PipelineMealItem[],
  dishes: DishLike[],
  envelopes: Array<VesselEnvelope | null>
): void {
  for (const [index, dish] of dishes.entries()) {
    const envelope = envelopes[index] ?? null;
    const mealItem = mealItems[index];
    const namesMatch =
      mealItem?.name.toLocaleLowerCase() === dish.name.toLocaleLowerCase();
    if (!mealItem || !namesMatch) continue;
    if (envelope) {
      mealItem.vessel = {
        family: envelope.family,
        tier:
          dish.vesselSize === undefined
            ? nearestContainerTier(
                {
                  family: envelope.family,
                  tier: envelope.tier,
                  dishClass: envelope.dishClass,
                  count: envelope.servings,
                  smallBowlG: envelope.smallBowlG,
                },
                mealItem.ingredients.reduce(
                  (sum, part) => sum + part.estimatedGrams,
                  0
                )
              )
            : envelope.tier,
        dishClass: envelope.dishClass,
        ...(envelope.servings !== 1 ? { count: envelope.servings } : {}),
        ...(envelope.smallBowlG ? { smallBowlG: envelope.smallBowlG } : {}),
        provenance: 'vessel_prior',
      };
    }
    if (!mealItem.vessel) {
      const pieceVessel = resolvePieceVessel(mealItem, dish);
      if (pieceVessel) mealItem.vessel = pieceVessel;
    }
  }
}
