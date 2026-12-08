import type { V2MatchCandidate } from '@/lib/ai/matching/candidate';
import {
  NUTRITION_KEYS,
  type NutritionValues,
} from '@/lib/ai/types/nutrition-values';
import type { UserContext } from '@/lib/ai/types/user-context';
import type { SingleCallDish } from '../schema';

export function dish(partial: Partial<SingleCallDish> = {}): SingleCallDish {
  return {
    n: 'Grilled chicken breast',
    en: 'grilled skinless chicken breast',
    how: 'grilled',
    amt: '',
    pieces: 1,
    gramsEach: 150,
    grams: 150,
    p: 46,
    c: 0,
    f: 5,
    kcal: 240,
    parts: [],
    ...partial,
  };
}

export function row(
  id: string,
  per100g: Partial<NutritionValues>,
  info: Partial<V2MatchCandidate['info']> = {}
): V2MatchCandidate {
  const nutrition = Object.fromEntries(
    NUTRITION_KEYS.map((key) => [key, per100g[key] ?? null])
  ) as unknown as NutritionValues;
  return {
    info: {
      ingredientName: id,
      foodCompositionId: id,
      matchedName: id,
      similarity: 0.95,
      confidence: 'high',
      state: 'cooked',
      ...info,
    },
    nutrition,
    inediblePct: null,
    prompt: { name: id, nameEn: id, score: 1 },
  } as V2MatchCandidate;
}

export function user(partial: Partial<UserContext> = {}): UserContext {
  return {
    goal: 'maintaining',
    aggression: 0,
    countryOfOrigin: 'US',
    countryOfResidence: 'US',
    inputLanguage: 'en',
    outputLanguage: 'en',
    cookingHabits: {
      oilUsage: 'normal',
      defaultRicePortion: 'medium',
      defaultProteinPortion: 'medium',
      brothConsumption: 'some',
    },
    ...partial,
  } as UserContext;
}
