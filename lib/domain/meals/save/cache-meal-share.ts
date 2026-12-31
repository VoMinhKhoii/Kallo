import type { QueryClient } from '@tanstack/react-query';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { isAccessLoss } from '@/lib/core/errors/kept-query-data';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';

export function cacheMealShare(
  client: QueryClient,
  { mealId, ...share }: { mealId: string } & NonNullable<PersistedMeal['share']>
) {
  const matches = (meal: PersistedMeal) => meal.id === mealId;
  const update = (meal: PersistedMeal) =>
    matches(meal) ? { ...meal, share } : meal;
  for (const [key, day] of client.getQueriesData<LoggingDayData>({
    queryKey: loggingDayKeys.all,
  })) {
    if (
      !day?.persistedMeals.some(matches) ||
      isAccessLoss(client.getQueryState(key)?.error)
    )
      continue;
    client.setQueryData(key, {
      ...day,
      persistedMeals: day.persistedMeals.map(update),
    });
  }
  for (const [key, meals] of client.getQueriesData<PersistedMeal[]>({
    queryKey: dailyMealsKeys.all,
  })) {
    if (!meals?.some(matches) || isAccessLoss(client.getQueryState(key)?.error))
      continue;
    client.setQueryData(key, meals.map(update));
  }
}
