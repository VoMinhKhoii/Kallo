import type { PersistedMeal } from '@/lib/actions/meals/types';
import {
  itemLabel,
  type ManualMealItem,
} from '@/lib/domain/logging/manual-logging';
import { checkMealOnDay } from './meal-presence';

export class ManualSaveBusyError extends Error {
  constructor() {
    super('A manual save is already in flight.');
    this.name = 'ManualSaveBusyError';
  }
}

export class SaveNotSentError extends Error {
  constructor(cause: unknown) {
    super('The save stopped before it was sent.', { cause });
    this.name = 'SaveNotSentError';
  }
}

export function manualSaveKey(draft: {
  userId: string | undefined;
  date: string;
  rowIds: readonly string[];
  items: ManualMealItem[];
  name: string;
}): string {
  return JSON.stringify([
    draft.userId ?? null,
    draft.date,
    draft.rowIds,
    draft.items.map((item) => [
      item.ingredient.id,
      item.grams,
      itemLabel(item),
    ]),
    draft.name.trim(),
  ]);
}

export async function findSavedMeal(input: {
  mealId: string;
  loggedDate: string;
  timezoneOffset: number;
}): Promise<PersistedMeal | null> {
  const result = await checkMealOnDay({
    mealId: input.mealId,
    date: input.loggedDate,
    timezoneOffset: input.timezoneOffset,
  });
  return result.status === 'present' ? result.meal : null;
}
