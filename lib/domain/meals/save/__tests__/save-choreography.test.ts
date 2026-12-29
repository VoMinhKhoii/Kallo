import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import { applyOptimisticMeal, rollbackMealCopy } from '../save-choreography';

it('rolling back one Log again preserves a concurrent copy and newer day edits', async () => {
  const client = new QueryClient();
  const date = '2026-12-17';
  const key = loggingDayKeys.byUserDateOffset('a', date, 0);
  const meal = (id: string) => ({ id }) as PersistedMeal;
  client.setQueryData<LoggingDayData>(key, {
    persistedMeals: [meal('first')],
    pendingConfirmations: [],
    markedComplete: false,
  });
  const attempt = await applyOptimisticMeal(client, 'a', date, meal('copy'));
  await applyOptimisticMeal(client, 'a', date, meal('other'));
  client.setQueryData<LoggingDayData>(key, (day) =>
    day ? { ...day, markedComplete: true } : day
  );
  rollbackMealCopy(client, 'copy', attempt);
  expect(client.getQueryData(key)).toMatchObject({
    markedComplete: true,
    persistedMeals: [meal('first'), meal('other')],
  });
  client.clear();
});
