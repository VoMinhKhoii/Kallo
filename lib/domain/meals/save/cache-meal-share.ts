import type { QueryClient, QueryKey } from '@tanstack/react-query';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { isAccessLoss } from '@/lib/core/errors/kept-query-data';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';

export function cacheMealShare(
  client: QueryClient,
  { mealId, ...share }: { mealId: string } & NonNullable<PersistedMeal['share']>
) {
  function patch(key: QueryKey, data: LoggingDayData | PersistedMeal[]) {
    const state = client.getQueryState(key);
    if (!state || isAccessLoss(state.error)) return;
    const filter = { queryKey: key, exact: true };
    const reading = state.fetchStatus !== 'idle';
    if (reading) void client.cancelQueries(filter, { revert: false });
    client.setQueryData(key, data, { updatedAt: state.dataUpdatedAt });
    if (reading || state.isInvalidated) void client.invalidateQueries(filter);
  }

  const matches = (meal: PersistedMeal) => meal.id === mealId;
  const update = (meal: PersistedMeal) =>
    matches(meal) ? { ...meal, share } : meal;
  for (const [key, day] of client.getQueriesData<LoggingDayData>({
    queryKey: loggingDayKeys.all,
  })) {
    if (!day?.persistedMeals.some(matches)) continue;
    patch(key, {
      ...day,
      persistedMeals: day.persistedMeals.map(update),
    });
  }
  for (const [key, meals] of client.getQueriesData<PersistedMeal[]>({
    queryKey: dailyMealsKeys.all,
  })) {
    if (meals?.some(matches)) patch(key, meals.map(update));
  }
}
