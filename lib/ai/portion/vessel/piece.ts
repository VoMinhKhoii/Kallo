import {
  nearestPieceTier,
  normalizeVesselToken,
} from '@/lib/ai/portion/vessel/geometry';
import type { PieceVessel } from '@/lib/ai/portion/vessel/types';

import { isDiscreteOilIngredient } from '@/lib/domain/nutrition/absorbed-oil';

const COATING_PART =
  /(?<![\p{L}\p{M}])(?:batter|breading|breadcrumbs?|bread crumbs|panko|coating|bột chiên(?: giòn| xù)?)(?![\p{L}\p{M}])/iu;

const DOMINANT_SHARE = 0.85;

/**
 * Cut-like tokens supported by the quantity resolver plus common Call-1
 * variants for the same physical piece/slice concepts.
 */
export const PIECE_UNIT_TOKENS = new Set([
  'mieng',
  'lat',
  'khuc',
  'khua',
  'khoanh',
  'phi le',
  'cuc',
  'fillet',
  'piece',
  'pieces',
  'slice',
  'slices',
  'steak',
  'steaks',
  'fillets',
  'filet',
  'filets',
  'chunk',
  'chunks',
  'cut',
  'cuts',
]);
const PIECE_UNIT_TOKENS_LONGEST_FIRST = [...PIECE_UNIT_TOKENS].sort(
  (a, b) => b.length - a.length
);

const ANIMAL_PROTEIN =
  /\b(ca|fish|salmon|tuna|basa|mackerel|cod|trout|bo|heo|thit|beef|pork|steak|ba chi|suon|lamb|cuu|thit de|goat|ga|chicken|vit|duck|muc|squid|tom|shrimp|prawn|cua|crab)\b/;

const FISH_OR_SEAFOOD =
  /\b(ca|fish|salmon|tuna|basa|mackerel|cod|trout|muc|squid|tom|shrimp|prawn|cua|crab)\b/;

const POULTRY = /\b(ga|chicken|vit|duck|turkey|quail|chim cut|cut bird)\b/;

const FOOD_GROUP_KIND_RULES: ReadonlyArray<{
  fragments: readonly string[];
  kind: PieceVessel['kind'] | null;
}> = [
  { fragments: ['sausages and luncheon meats'], kind: null },
  {
    fragments: [
      'finfish and shellfish products',
      'fish, shellfish and products',
    ],
    kind: 'fish',
  },
  { fragments: ['poultry products'], kind: 'poultry' },
  {
    fragments: [
      'beef products',
      'pork products',
      'lamb, veal, and game products',
    ],
    kind: 'meat',
  },
];

function normalizeWords(value: string): string {
  return normalizeVesselToken(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function trailingPieceUnit(rawName: string | undefined): string | null {
  const normalized = normalizeWords(rawName ?? '');
  if (!normalized) return null;
  return (
    PIECE_UNIT_TOKENS_LONGEST_FIRST.find(
      (token) => normalized === token || normalized.endsWith(` ${token}`)
    ) ?? null
  );
}

function isAnimalProtein(names: string): boolean {
  return ANIMAL_PROTEIN.test(normalizeWords(names));
}

function pieceKind(names: string): PieceVessel['kind'] {
  const normalized = normalizeWords(names);
  if (FISH_OR_SEAFOOD.test(normalized)) return 'fish';
  if (POULTRY.test(normalized)) return 'poultry';
  return 'meat';
}

/** The piece kind a food group implies, or null when its foods are not cut
 *  into pieces (sausages and everything outside meat, poultry and fish). */
export function pieceKindFromFoodGroup(
  foodGroupEn: string,
  names: string
): PieceVessel['kind'] | null {
  const normalized = foodGroupEn.trim().toLocaleLowerCase('en');
  if (normalized === 'meat and meat products') {
    return pieceKind(names);
  }
  for (const rule of FOOD_GROUP_KIND_RULES) {
    if (rule.fragments.some((fragment) => normalized.includes(fragment))) {
      return rule.kind;
    }
  }
  return null;
}

export interface PieceDishLike {
  /** The whole dish's count ("2 miếng tonkatsu"), read when the food has none. */
  dishCount?: { count: number; unitToken: string } | null;
  ingredients: Array<{
    rawName?: string;
    canonicalName?: string;
    count?: number;
    unitToken?: string;
  }>;
}

export interface PieceMealItemLike {
  vessel?: unknown;
  ingredients: Array<{
    ingredientName: string;
    estimatedGrams: number;
    foodGroupEn?: string;
  }>;
}

/** Derive deterministic piece metadata from Call-1 quantity evidence. */
export function resolvePieceVessel(
  mealItem: PieceMealItemLike,
  dish: PieceDishLike
): (PieceVessel & { provenance: 'piece_prior' }) | null {
  if (mealItem.vessel || mealItem.ingredients.length === 0) return null;

  const substantial = mealItem.ingredients.filter((ingredient) => {
    const source = dish.ingredients.find(
      (part) => part.rawName === ingredient.ingredientName
    );
    const names = [ingredient.ingredientName, source?.canonicalName ?? ''];
    return (
      !names.some(isDiscreteOilIngredient) &&
      !names.some((name) => COATING_PART.test(name.normalize('NFC')))
    );
  });
  const displayedTotal = substantial.reduce(
    (sum, ingredient) => sum + ingredient.estimatedGrams,
    0
  );
  if (!(displayedTotal > 0)) return null;

  const dominantIngredients = substantial
    .map((ingredient) => ({
      ingredient,
      share: ingredient.estimatedGrams / displayedTotal,
    }))
    .filter(({ share }) => share >= DOMINANT_SHARE);
  if (dominantIngredients.length !== 1) return null;

  const dominant = dominantIngredients[0];
  const dominantName = normalizeWords(dominant.ingredient.ingredientName);
  if (!dominantName) return null;

  const sources = dish.ingredients.filter(
    (ingredient) =>
      normalizeWords(ingredient.rawName ?? '') === dominantName ||
      normalizeWords(ingredient.canonicalName ?? '') === dominantName
  );
  if (sources.length !== 1) return null;

  const source = sources[0];
  // A counted dish ("2 miếng tonkatsu") carries its count on the dish, and
  // its main food describes one piece.
  const own = source.count !== undefined;
  const count = own ? source.count : dish.dishCount?.count;
  if (count === undefined || count < 1) return null;
  // Call 1 sometimes preserves an English cut noun inside rawName instead of
  // repeating it as unitToken ("1 salmon fillet" → rawName="salmon fillet").
  // Recover only an allowlisted TRAILING cut and only when the model already
  // preserved the user's count. This affects the transient picker decoration;
  // it does not rename the food or change the estimated grams.
  const typedUnit = own ? source.unitToken : dish.dishCount?.unitToken;
  const unitToken = typedUnit
    ? normalizeWords(typedUnit)
    : trailingPieceUnit(source.rawName);
  if (!unitToken || !PIECE_UNIT_TOKENS.has(unitToken)) {
    return null;
  }

  const sourceNames = `${dominant.ingredient.ingredientName} ${source.rawName} ${source.canonicalName}`;
  const kind = dominant.ingredient.foodGroupEn
    ? pieceKindFromFoodGroup(dominant.ingredient.foodGroupEn, sourceNames)
    : isAnimalProtein(sourceNames)
      ? pieceKind(sourceNames)
      : null;
  if (!kind) return null;

  const dominantGrams = displayedTotal * dominant.share;
  return {
    family: 'piece',
    tier: nearestPieceTier(dominantGrams / count),
    count,
    kind,
    provenance: 'piece_prior',
  };
}
