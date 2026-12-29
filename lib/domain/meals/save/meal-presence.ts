import type {
  ConfirmMealResponse,
  PersistedMeal,
} from '@/lib/actions/meals/types';
import { fetchMealsByDate } from '@/lib/domain/meals/meals-client';

const MEAL_CHECK_TIMEOUT_MS = 10_000;

export type MealPresence =
  | { status: 'present'; meal: PersistedMeal }
  | { status: 'absent' }
  | { status: 'unknown'; error: unknown };

export class MealPresenceUnknownError extends Error {
  constructor(cause: unknown) {
    super('Could not read the day to check the meal.', { cause });
    this.name = 'MealPresenceUnknownError';
  }
}

export async function checkMealOnDay(input: {
  mealId: string;
  date: string;
  timezoneOffset: number;
}): Promise<MealPresence> {
  try {
    const meals = await fetchMealsByDate(
      { date: input.date, timezoneOffset: input.timezoneOffset },
      { cache: 'no-store', signal: AbortSignal.timeout(MEAL_CHECK_TIMEOUT_MS) }
    );
    const meal = meals.find((candidate) => candidate.id === input.mealId);
    return meal ? { status: 'present', meal } : { status: 'absent' };
  } catch (error) {
    return { status: 'unknown', error };
  }
}

export async function recoverSavedMeal(
  error: unknown,
  input: { mealId: string; date: string; timezoneOffset: number }
): Promise<ConfirmMealResponse> {
  const check = await checkMealOnDay(input);
  if (check.status === 'present') {
    return { mealId: check.meal.id, meal: check.meal };
  }
  throw check.status === 'unknown'
    ? new MealPresenceUnknownError(check.error)
    : error;
}
