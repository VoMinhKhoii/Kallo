import type {
  DecomposedIngredient,
  DecomposedMealItem,
  MealDecomposition,
} from '@/lib/ai/types/decomposition';

export type DecomposedIngredientWithId = DecomposedIngredient & {
  ingredientId: string;
};
export type DecomposedMealItemWithId = Omit<
  DecomposedMealItem,
  'ingredients'
> & {
  mealItemId: string;
  ingredients: DecomposedIngredientWithId[];
};
export type MealDecompositionWithIds = Omit<MealDecomposition, 'mealItems'> & {
  mealItems: DecomposedMealItemWithId[];
};
